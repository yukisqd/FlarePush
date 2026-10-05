/**
 * Dependency health for GET /api/v1/health.
 *
 * Contract (stable, documented in README):
 *   { ok: boolean, db: boolean, redis: boolean, s3: boolean }
 *
 * `ok` is true only when db AND redis are up. S3 is reported but deliberately
 * excluded from `ok`: the send path (text, data, topics, scheduling, history)
 * works without object storage, so a dead bucket must not page anyone. Only
 * POST /upload/image degrades, and it fails with a clear error.
 *
 * SECURITY: this service returns booleans and nothing else. No host, no bucket
 * name, no connection string, no env value and no upstream error message ever
 * reaches the response body or the log line. Upstream errors are logged as a
 * bare dependency name.
 */

export const HEALTH_PROBE_TIMEOUT_MS = 1000;

export interface HealthReport {
  /** True only when db and redis are both reachable. */
  ok: boolean;
  db: boolean;
  redis: boolean;
  /** Object storage. Reported for the upload path; does not affect `ok`. */
  s3: boolean;
}

export type DependencyName = 'db' | 'redis' | 's3';

export interface HealthProbes {
  db(): Promise<unknown>;
  redis(): Promise<unknown>;
  s3(): Promise<unknown>;
}

type ProbeName = keyof HealthProbes;

/** Resolves true when the probe settles in time, false on throw or timeout. */
async function probeWithTimeout(
  name: ProbeName,
  probe: () => Promise<unknown>,
  timeoutMs: number
): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settledHealthy = false;
  try {
    const timeout = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), timeoutMs);
    });
    settledHealthy = await Promise.race([
      probe().then(
        () => true,
        () => false
      ),
      timeout,
    ]);
    return settledHealthy;
  } catch {
    // Defensive: a probe factory that throws synchronously still reads false.
    return false;
  } finally {
    if (timer) clearTimeout(timer);
    // Only failures are logged, and only the bare dependency name. A liveness
    // probe is polled often, so a per-success line would be noise; upstream
    // error text can embed hosts or credentials, so it is never logged.
    if (!settledHealthy) {
      console.warn(`[health] dependency "${name}" is unavailable`);
    }
  }
}

/**
 * Default probes built from the real drivers. Overridable so unit tests can
 * mock every driver and assert the response shape without any infrastructure.
 */
export function createDefaultProbes(): HealthProbes {
  return {
    async db() {
      const { pool } = await import('../db');
      // Tagged-template call is the documented postgres.js query API.
      return await pool`SELECT 1`;
    },

    async redis() {
      const { createRedisConnection } = await import('../workers/queue');
      const client = createRedisConnection();
      try {
        return await client.ping();
      } finally {
        // One-shot check: do not hold an idle connection open for a liveness
        // probe. ioredis reconnects on demand for the worker/queue.
        client.disconnect();
      }
    },

    async s3() {
      const { S3Client } = await import('bun');
      const { readUploadConfig, UploadFailedError } = await import('./upload.service');
      let config;
      try {
        config = readUploadConfig();
      } catch (err) {
        // Unconfigured storage is a healthy "s3: false", not a crash.
        if (err instanceof UploadFailedError) return { configured: false };
        throw err;
      }
      const client = new S3Client({
        endpoint: config.endpoint,
        bucket: config.bucket,
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
        region: config.region,
      });
      // Bun's S3Client has no HeadBucket. list() round-trips the bucket with
      // the configured credentials and throws on an unreachable endpoint, a
      // missing bucket, or rejected credentials. A bare list() asks for one
      // page, which is the cheapest round-trip available.
      return await client.list({});
    },
  };
}

export class HealthService {
  private probes: HealthProbes | null;
  private readonly timeoutMs: number;

  constructor(probes?: Partial<HealthProbes>, timeoutMs: number = HEALTH_PROBE_TIMEOUT_MS) {
    this.probes = { ...createDefaultProbes(), ...(probes ?? {}) } as HealthProbes;
    this.timeoutMs = timeoutMs;
  }

  /** Test hook: replace the drivers wholesale. */
  setProbes(probes: Partial<HealthProbes>): void {
    this.probes = { ...createDefaultProbes(), ...probes } as HealthProbes;
    return;
  }

  async check(): Promise<HealthReport> {
    const [db, redis, s3] = await Promise.all([
      probeWithTimeout('db', () => this.probes!.db(), this.timeoutMs),
      probeWithTimeout('redis', () => this.probes!.redis(), this.timeoutMs),
      probeWithTimeout('s3', () => this.probes!.s3(), this.timeoutMs),
    ]);

    return { ok: db && redis, db, redis, s3 };
  }
}

export const healthService = new HealthService();

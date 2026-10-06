import { describe, expect, it, mock } from 'bun:test';
import { HealthService, HEALTH_PROBE_TIMEOUT_MS } from './health.service';
import { UploadFailedError } from './upload.service';
import { resolveEnvironment } from '../config/queue-config';

// `env` is derived from NODE_ENV at call time, so tests must not hardcode it.
const ENV = resolveEnvironment(process.env.NODE_ENV);

const ok = async () => undefined;
const boom = async () => {
  throw new Error('upstream exploded');
};

describe('HealthService', () => {
  it('reports the exact documented shape when every dependency is up', async () => {
    const service = new HealthService({
      db: mock(ok),
      redis: mock(ok),
      s3: mock(ok),
    });

    const report = await service.check();

    expect(Object.keys(report).sort()).toEqual(['db', 'env', 'ok', 'redis', 's3']);
    expect(report).toEqual({ ok: true, db: true, redis: true, s3: true, env: ENV });
    // Every value except the coarse env label stays a boolean.
    for (const [key, value] of Object.entries(report)) {
      if (key === 'env') {
        expect(['dev', 'test', 'production']).toContain(value);
      } else {
        expect(typeof value).toBe('boolean');
      }
    }
  });

  it('keeps ok true when only s3 is down (text send does not need storage)', async () => {
    const service = new HealthService({ db: mock(ok), redis: mock(ok), s3: mock(boom) });

    const report = await service.check();

    expect(report).toEqual({ ok: true, db: true, redis: true, s3: false, env: ENV });
  });

  it('reports ok false when db is down', async () => {
    const service = new HealthService({ db: mock(boom), redis: mock(ok), s3: mock(ok) });

    expect(await service.check()).toEqual({ ok: false, db: false, redis: true, s3: true, env: ENV });
  });

  it('reports ok false when redis is down', async () => {
    const service = new HealthService({ db: mock(ok), redis: mock(boom), s3: mock(ok) });

    expect(await service.check()).toEqual({ ok: false, db: true, redis: false, s3: true, env: ENV });
  });

  it('reports ok false only when both db and redis are down', async () => {
    const service = new HealthService({ db: mock(boom), redis: mock(boom), s3: mock(ok) });

    expect(await service.check()).toEqual({ ok: false, db: false, redis: false, s3: true, env: ENV });
  });

  it('never throws when a driver rejects', async () => {
    const service = new HealthService({
      db: mock(async () => {
        throw new Error('pg down');
      }),
      redis: mock(async () => {
        throw new Error('redis down');
      }),
      s3: mock(async () => {
        throw new Error('s3 down');
      }),
    });

    const report = await service.check();
    expect(report).toEqual({ ok: false, db: false, redis: false, s3: false, env: ENV });
  });

  it('never throws when a probe factory throws synchronously', async () => {
    const service = new HealthService({
      db: mock(() => {
        throw new Error('constructed badly');
      }),
      redis: mock(ok),
      s3: mock(ok),
    });

    expect((await service.check()).db).toBe(false);
  });

  it('times out a hanging probe and reports false within the budget', async () => {
    const hang = () => new Promise<never>(() => {});
    const service = new HealthService({ db: mock(hang), redis: mock(ok), s3: mock(ok) }, 60);

    const startedAt = Date.now();
    const report = await service.check();
    const elapsed = Date.now() - startedAt;

    expect(report.db).toBe(false);
    expect(report.ok).toBe(false);
    // Must resolve near the timeout, not hang forever.
    expect(elapsed).toBeLessThan(2000);
  });

  it('defaults to a one second probe timeout', () => {
    expect(HEALTH_PROBE_TIMEOUT_MS).toBe(1000);
  });

  it('treats unconfigured object storage as s3 false, not a crash', async () => {
    const service = new HealthService({
      db: mock(ok),
      redis: mock(ok),
      s3: mock(async () => {
        throw new UploadFailedError('Object storage is not configured');
      }),
    });

    const report = await service.check();
    expect(report.s3).toBe(false);
    // Storage being absent must not make the API look unhealthy.
    expect(report.ok).toBe(true);
  });

  it('never leaks a secret or host through the response body', async () => {
    const leakyError = new Error(
      'connect postgres://flarepush:hunter2@db.internal:5432/flarepush failed; ' +
        'key=-----BEGIN PRIVATE KEY-----abc-----END PRIVATE KEY-----'
    );
    const service = new HealthService({
      db: mock(async () => {
        throw leakyError;
      }),
      redis: mock(async () => {
        throw new Error('redis://:supersecret@cache.internal:6379 refused');
      }),
      s3: mock(async () => {
        throw new Error('s3://AKIAIOSFODNN7EXAMPLE:secret@minio.internal/flarepush');
      }),
    });

    const report = await service.check();
    const body = JSON.stringify(report);

    // Exact body, including env: this is a public contract and a stable key
    // order is what stops an accidental extra field from shipping.
    expect(body).toBe(`{"ok":false,"db":false,"redis":false,"s3":false,"env":"${ENV}"}`);
    for (const secret of [
      'hunter2',
      'supersecret',
      'AKIAIOSFODNN7EXAMPLE',
      'db.internal',
      'cache.internal',
      'minio.internal',
      'BEGIN PRIVATE KEY',
      'postgres://',
      'redis://',
    ]) {
      expect(body).not.toContain(secret);
    }
  });

  it('does not leak env secrets when drivers are up either', async () => {
    const service = new HealthService({ db: mock(ok), redis: mock(ok), s3: mock(ok) });

    const body = JSON.stringify(await service.check());
    for (const name of ['JWT_SECRET', 'ENCRYPTION_KEY', 'S3_SECRET_KEY', 'S3_ACCESS_KEY']) {
      const value = process.env[name];
      if (value) expect(body).not.toContain(value);
    }
    expect(body).not.toContain('DATABASE_URL');
    expect(body).not.toContain('REDIS_URL');
    // `env` is a label only. It must never grow a prefix, host or db number.
    expect(body).not.toContain('bull:');
    expect(body).not.toContain('6379');
    expect(body).not.toContain('redis://');
  });

  it('setProbes swaps drivers without touching the real ones', async () => {
    const service = new HealthService({ db: mock(ok), redis: mock(ok), s3: mock(ok) });
    expect((await service.check()).ok).toBe(true);

    service.setProbes({ db: mock(boom) });
    expect((await service.check()).db).toBe(false);
  });
});

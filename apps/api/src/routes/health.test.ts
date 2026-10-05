import { describe, expect, it, afterAll } from 'bun:test';
import { app } from '../index';
import { healthService } from '../services/health.service';

const B = 'http://localhost/api/v1';

describe('GET /api/v1/health', () => {
  afterAll(() => {
    // Restore the real drivers. Deliberately do NOT close the postgres pool:
    // it is a shared module-level singleton and sibling integration suites in
    // the same bun test process still need it.
    healthService.setProbes({});
  });

  it('is public — no JWT required', async () => {
    const res = await app.handle(new Request(`${B}/health`));
    expect(res.status).toBe(200);
  });

  it('returns exactly { ok, db, redis, s3 } against real docker services', async () => {
    const res = await app.handle(new Request(`${B}/health`));
    const body = (await res.json()) as Record<string, unknown>;

    expect(Object.keys(body).sort()).toEqual(['db', 'ok', 'redis', 's3']);
    expect(typeof body.ok).toBe('boolean');
    expect(typeof body.db).toBe('boolean');
    expect(typeof body.redis).toBe('boolean');
    expect(typeof body.s3).toBe('boolean');
    for (const value of Object.values(body)) {
      expect(typeof value).toBe('boolean');
    }
  });

  it('reports db and redis up when compose is running', async () => {
    const body = (await (await app.handle(new Request(`${B}/health`))).json()) as any;
    expect(body.db).toBe(true);
    expect(body.redis).toBe(true);
    expect(body.ok).toBe(true);
  });

  it('keeps ok true when only object storage is unavailable', async () => {
    healthService.setProbes({
      s3: async () => {
        throw new Error('bucket unreachable');
      },
    });

    const body = (await (await app.handle(new Request(`${B}/health`))).json()) as any;

    expect(body).toEqual({ ok: true, db: true, redis: true, s3: false });
  });

  it('never returns env secrets, hosts or connection strings', async () => {
    const body = await (await app.handle(new Request(`${B}/health`))).text();

    const forbidden = [
      'JWT_SECRET',
      'ENCRYPTION_KEY',
      'S3_SECRET_KEY',
      'S3_ACCESS_KEY',
      'DATABASE_URL',
      'REDIS_URL',
      'postgres://',
      'redis://',
      'http://',
      'localhost:9000',
      'minioadmin',
      'BEGIN PRIVATE KEY',
    ];

    for (const secret of forbidden) {
      expect(body).not.toContain(secret);
    }

    // And no actual env values, whatever they are.
    for (const name of [
      'JWT_SECRET',
      'ENCRYPTION_KEY',
      'S3_SECRET_KEY',
      'S3_ACCESS_KEY',
      'DATABASE_URL',
      'REDIS_URL',
    ]) {
      const value = process.env[name];
      if (value) expect(body).not.toContain(value);
    }
  });

  it('still answers 200 with ok false when a core dependency is down', async () => {
    healthService.setProbes({
      db: async () => {
        throw new Error('pg down');
      },
    });

    const res = await app.handle(new Request(`${B}/health`));
    const body = (await res.json()) as any;

    expect(res.status).toBe(200);
    expect(body.ok).toBe(false);
    expect(body.db).toBe(false);
    expect(body.redis).toBe(true);
  });
});

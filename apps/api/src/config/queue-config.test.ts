import { describe, expect, it } from 'bun:test';
import {
  PUSH_QUEUE_NAME,
  REDIS_PREFIX,
  assertQueueIsolation,
  checkQueueIsolation,
  resolveEnvironment,
  resolveQueueConfig,
  resolveQueuePrefix,
  resolveRedisUrl,
} from './queue-config';

/**
 * These tests exist because this configuration is load-bearing and silent.
 *
 * A queue-namespace mistake produces no error at boot in the default case: jobs
 * are simply written somewhere another process drains them. The symptom is a
 * test that fails somewhere unrelated ("app is inactive"), or in the worst case
 * a production queue losing jobs to a developer machine. So every branch of the
 * resolution logic is pinned here, including the fail-fast guard.
 */

const baseEnv = (overrides: Record<string, string | undefined> = {}) => {
  const env: Record<string, string | undefined> = { ...overrides };
  for (const key of Object.keys(env)) {
    if (env[key] === undefined) delete env[key];
  }
  return env as NodeJS.ProcessEnv;
};

describe('resolveEnvironment', () => {
  it('maps NODE_ENV to exactly one environment', () => {
    expect(resolveEnvironment('test')).toBe('test');
    expect(resolveEnvironment('production')).toBe('production');
    expect(resolveEnvironment('prod')).toBe('production');
    expect(resolveEnvironment('development')).toBe('dev');
    expect(resolveEnvironment(undefined)).toBe('dev');
    expect(resolveEnvironment('')).toBe('dev');
  });

  it('is case and whitespace insensitive', () => {
    expect(resolveEnvironment('  TEST ')).toBe('test');
    expect(resolveEnvironment('Production')).toBe('production');
  });

  it('never falls back to production for an unrecognised NODE_ENV', () => {
    // An unknown value must not silently earn the unprefixed `bull:` namespace,
    // which is the production queue.
    for (const value of ['staging', 'preview', 'ci', 'banana', 'prod-ish']) {
      expect(resolveEnvironment(value)).not.toBe('production');
      expect(resolveEnvironment(value)).toBe('dev');
    }
  });
});

describe('resolveRedisUrl', () => {
  it('uses REDIS_URL for dev', () => {
    const url = resolveRedisUrl('dev', baseEnv({ REDIS_URL: 'redis://cache:6379/0' }));
    expect(url).toBe('redis://cache:6379/0');
  });

  it('defaults to localhost:6379 db 0 when REDIS_URL is unset', () => {
    expect(resolveRedisUrl('dev', baseEnv())).toBe('redis://localhost:6379');
  });

  it('prefers REDIS_URL_TEST for the test environment', () => {
    const url = resolveRedisUrl(
      'test',
      baseEnv({
        REDIS_URL: 'redis://cache:6379/0',
        REDIS_URL_TEST: 'redis://testcache:6379/9',
      })
    );
    expect(url).toBe('redis://testcache:6379/9');
  });

  it('derives db 1 from REDIS_URL rather than sharing db 0 with dev', () => {
    const url = resolveRedisUrl('test', baseEnv({ REDIS_URL: 'redis://cache:6379' }));
    expect(url).toContain('/1');
    expect(url).not.toContain('/0');
  });

  it('preserves an explicit db already present in REDIS_URL', () => {
    // Only the path is rewritten when REDIS_URL names one; an operator who
    // deliberately configured db 5 for tests keeps it.
    const url = resolveRedisUrl('test', baseEnv({ REDIS_URL: 'redis://cache:6379/5' }));
    expect(url).toContain('/5');
  });

  it('preserves credentials and host when deriving the test db', () => {
    const url = resolveRedisUrl(
      'test',
      baseEnv({ REDIS_URL: 'redis://user:pass@cache.internal:6379' })
    );
    expect(url).toContain('user:pass');
    expect(url).toContain('cache.internal');
    expect(url).toContain('/1');
  });

  it('ignores REDIS_URL_TEST outside the test environment', () => {
    // A stray REDIS_URL_TEST in a shell must not move a dev process off db 0.
    const url = resolveRedisUrl(
      'dev',
      baseEnv({ REDIS_URL: 'redis://cache:6379/0', REDIS_URL_TEST: 'redis://other:6379/9' })
    );
    expect(url).toBe('redis://cache:6379/0');
  });
});

describe('resolveQueuePrefix', () => {
  it('gives each environment a distinct namespace', () => {
    expect(resolveQueuePrefix('production', baseEnv())).toBe(REDIS_PREFIX.production);
    expect(resolveQueuePrefix('dev', baseEnv())).toBe(REDIS_PREFIX.dev);
    expect(resolveQueuePrefix('test', baseEnv())).toBe(REDIS_PREFIX.test);
  });

  it('namespaces are pairwise distinct — the whole point of this module', () => {
    const all = new Set(Object.values(REDIS_PREFIX));
    expect(all.size).toBe(Object.values(REDIS_PREFIX).length);
  });

  it('honours an explicit BULLMQ_PREFIX override', () => {
    expect(resolveQueuePrefix('production', baseEnv({ BULLMQ_PREFIX: 'bull:stack2:' }))).toBe(
      'bull:stack2:'
    );
  });
});

describe('resolveQueueConfig', () => {
  it('pairs the test Redis with the test prefix', () => {
    const config = resolveQueueConfig(
      baseEnv({ NODE_ENV: 'test', REDIS_URL: 'redis://cache:6379/0' })
    );
    expect(config.env).toBe('test');
    expect(config.prefix).toBe(REDIS_PREFIX.test);
    expect(config.redisUrl).toContain('/1');
  });

  it('pairs the dev Redis with the dev prefix', () => {
    const config = resolveQueueConfig(baseEnv({ NODE_ENV: 'development', REDIS_URL: 'redis://c:6379/0' }));
    expect(config.env).toBe('dev');
    expect(config.prefix).toBe(REDIS_PREFIX.dev);
    expect(config.redisUrl).toBe('redis://c:6379/0');
  });

  it('uses one queue name everywhere so job-id semantics cannot drift', () => {
    for (const nodeEnv of ['test', 'development', 'production']) {
      expect(resolveQueueConfig(baseEnv({ NODE_ENV: nodeEnv })).queueName).toBe(PUSH_QUEUE_NAME);
    }
  });
});

describe('checkQueueIsolation', () => {
  it('passes for a correctly isolated test process', () => {
    expect(
      checkQueueIsolation({ env: 'test', prefix: REDIS_PREFIX.test })
    ).toBeNull();
  });

  it('passes for dev and production (only tests need isolation)', () => {
    expect(checkQueueIsolation({ env: 'dev', prefix: REDIS_PREFIX.dev })).toBeNull();
    expect(checkQueueIsolation({ env: 'production', prefix: REDIS_PREFIX.production })).toBeNull();
  });

  it('blocks a test worker on the production namespace', () => {
    const problem = checkQueueIsolation({ env: 'test', prefix: REDIS_PREFIX.production });
    expect(problem).toContain('production');
    expect(problem).toContain(REDIS_PREFIX.test);
  });

  it('blocks a test worker on the dev namespace', () => {
    // This is the exact configuration that caused the original bug.
    const problem = checkQueueIsolation({ env: 'test', prefix: REDIS_PREFIX.dev });
    expect(problem).toContain(REDIS_PREFIX.dev);
    expect(problem).toContain(REDIS_PREFIX.test);
  });

  it('blocks any non-test prefix under NODE_ENV=test', () => {
    for (const prefix of ['bull:', 'bull:dev:', 'bull:stack2:', '', 'queue:']) {
      expect(checkQueueIsolation({ env: 'test', prefix })).not.toBeNull();
    }
  });

  it('names the offending prefix in the message so the fix is obvious', () => {
    const problem = checkQueueIsolation({ env: 'test', prefix: 'bull:custom:' });
    expect(problem).toContain('bull:custom:');
  });
});

describe('assertQueueIsolation', () => {
  it('does not throw for an isolated test configuration', () => {
    expect(() =>
      assertQueueIsolation(baseEnv({ NODE_ENV: 'test', BULLMQ_PREFIX: REDIS_PREFIX.test }))
    ).not.toThrow();
  });

  it('throws for a test process sharing the dev namespace', () => {
    expect(() =>
      assertQueueIsolation(baseEnv({ NODE_ENV: 'test', BULLMQ_PREFIX: REDIS_PREFIX.dev }))
    ).toThrow(/Refusing to start/);
  });

  it('throws for a test process with no prefix override but a production override', () => {
    expect(() =>
      assertQueueIsolation(
        baseEnv({ NODE_ENV: 'test', BULLMQ_PREFIX: REDIS_PREFIX.production })
      )
    ).toThrow(/Refusing to start/);
  });

  it('never throws for a non-test environment', () => {
    // A misconfigured production prefix must not block a production boot; only
    // tests are held to the isolation rule.
    expect(() =>
      assertQueueIsolation(baseEnv({ NODE_ENV: 'production', BULLMQ_PREFIX: REDIS_PREFIX.dev }))
    ).not.toThrow();
  });
});

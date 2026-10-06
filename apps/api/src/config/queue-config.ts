/**
 * Single source of truth for which Redis a process may talk to, and which
 * BullMQ namespace it may use inside that Redis.
 *
 * WHY THIS EXISTS
 *
 * A dev API and the e2e API were both pointed at the same Redis with the same
 * default `bull:` prefix and the same queue name. They therefore shared one
 * queue, so a `dev:api` with the worker enabled drained jobs the e2e suite had
 * enqueued. Two concrete failures came out of that:
 *
 *   1. The dev worker processed an e2e job and called
 *      FirebaseService.getAppClient(), which deactivates an app on a
 *      credential error. The e2e apps carry deliberately fake service-account
 *      keys, so this reliably flipped `firebase_apps.is_active` to false
 *      mid-test, and the composer's checkbox (`:disabled="!app.isActive"`)
 *      became unclickable. The resulting failure was "app is inactive",
 *      pointing nowhere near the real cause.
 *   2. Delivery-status assertions raced a worker that had no business running
 *      against that job.
 *
 * Isolating the *queue namespace* is what actually fixes this. A separate Redis
 * logical database alone is not enough: BullMQ's prefix is part of the key
 * layout, and two processes with the same prefix on the same db are still one
 * queue. So both are varied.
 *
 * THE CONTRACT
 *
 *   process        Redis                    prefix          queue        worker
 *   -------------- ------------------------ --------------- ------------ ------
 *   dev:api        REDIS_URL (db 0)         bull:dev:       push-send    on
 *   NODE_ENV=test  REDIS_URL_TEST (db 1)   bull:test:      push-send    on
 *   prod compose   REDIS_URL (db 0)         bull:           push-send    on
 *
 * The queue NAME is intentionally identical across environments. Isolation
 * comes from the prefix, and sharing one name keeps job-id semantics
 * (see buildPushJobId) identical everywhere, so no environment can drift into
 * a subtly different job layout.
 */

export const PUSH_QUEUE_NAME = 'push-send';

/** Prefix per environment. Two processes may only share a queue if these match. */
export const REDIS_PREFIX = {
  production: 'bull:',
  dev: 'bull:dev:',
  test: 'bull:test:',
} as const;

export type Environment = keyof typeof REDIS_PREFIX;

const PROD_LIKE_ENVIRONMENTS = new Set(['production', 'prod']);

/**
 * Resolves the environment name from NODE_ENV.
 *
 * Anything that is not production-like is `dev`, except an explicit `test`.
 * Unknown values deliberately fall back to `dev`: an unrecognised NODE_ENV must
 * never silently earn production credentials or the unprefixed `bull:` queue.
 *
 * Takes the value as an argument rather than reading the global, so callers
 * (and tests) can resolve any environment without mutating process.env. Note
 * that `bun test` sets NODE_ENV=test globally, so a bare default here would
 * silently report 'test' for any environment the caller forgot to pass.
 */
export function resolveEnvironment(nodeEnv: string | undefined): Environment {
  const raw = (nodeEnv ?? '').trim().toLowerCase();
  if (raw === 'test') return 'test';
  if (PROD_LIKE_ENVIRONMENTS.has(raw)) return 'production';
  return 'dev';
}

/**
 * Redis connection string for the current environment.
 *
 * Tests read REDIS_URL_TEST and fall back to REDIS_URL with db 1 appended, so a
 * developer with only the plain REDIS_URL set still gets an isolated db rather
 * than silently falling back to the shared db 0.
 */
export function resolveRedisUrl(
  env: Environment,
  envVars: NodeJS.ProcessEnv = process.env
): string {
  if (env === 'test') {
    const explicit = envVars.REDIS_URL_TEST;
    if (explicit) return explicit;

    const base = envVars.REDIS_URL || 'redis://localhost:6379';
    const url = new URL(base);

    // db 0 is the dev/prod database and is never safe to share with tests, so
    // it is rewritten even when the URL names it explicitly. Any other db is
    // assumed to have been chosen deliberately and is left alone.
    const currentDb = url.pathname.replace(/^\//, '');
    if (currentDb === '' || currentDb === '0') {
      url.pathname = '/1';
    }
    return url.toString();
  }

  return envVars.REDIS_URL || 'redis://localhost:6379';
}

/**
 * BullMQ key prefix for the current environment.
 *
 * Read from REDIS_PREFIX explicitly rather than inferred, so it always matches
 * the environment that chose the Redis URL above.
 */
export function resolveQueuePrefix(
  env: Environment,
  envVars: NodeJS.ProcessEnv = process.env
): string {
  // Escape hatch for deployments that must pin a prefix (e.g. a shared Redis
  // where several prod stacks need distinct namespaces).
  const override = envVars.BULLMQ_PREFIX;
  if (override) return override;

  return REDIS_PREFIX[env];
}

/**
 * The resolved queue configuration for this process.
 *
 * Computed once per environment so a mismatch between URL and prefix is caught
 * in one place rather than at first enqueue.
 */
export function resolveQueueConfig(
  envVars: NodeJS.ProcessEnv = process.env
): { env: Environment; redisUrl: string; prefix: string; queueName: string } {
  const env = resolveEnvironment(envVars.NODE_ENV);
  return {
    env,
    redisUrl: resolveRedisUrl(env, envVars),
    prefix: resolveQueuePrefix(env, envVars),
    queueName: PUSH_QUEUE_NAME,
  };
}

/**
 * Fails fast when a test process is pointed at a non-test namespace.
 *
 * A test worker sharing `bull:` or `bull:dev:` would recreate the exact bug this
 * module exists to prevent, and it would do so silently: jobs would simply
 * vanish into another process's queue and assertions would fail far from the
 * cause. Refusing to boot is the only safe outcome.
 *
 * Returns an error message, or null when the configuration is safe. Callers
 * decide whether that is fatal — see assertQueueIsolation below.
 */
export function checkQueueIsolation(config: {
  env: Environment;
  prefix: string;
}): string | null {
  if (config.env !== 'test') return null;

  // A test process pointed at the unprefixed namespace is the production queue.
  if (config.prefix === REDIS_PREFIX.production) {
    return (
      `Refusing to start: NODE_ENV=test but the BullMQ prefix is "${config.prefix}" ` +
      `(the production namespace). Set BULLMQ_PREFIX="${REDIS_PREFIX.test}" or ` +
      `REDIS_URL_TEST, otherwise test jobs would be consumed by a production worker.`
    );
  }

  // Any non-test prefix is a shared namespace with dev or another stack. Only
  // the test prefix itself is guaranteed private.
  if (config.prefix !== REDIS_PREFIX.test) {
    return (
      `Refusing to start: NODE_ENV=test requires the "${REDIS_PREFIX.test}" prefix ` +
      `but found "${config.prefix}". A test worker must not share a queue with ` +
      `another process. Set BULLMQ_PREFIX="${REDIS_PREFIX.test}".`
    );
  }

  return null;
}

/** Throwing form of checkQueueIsolation, for use at worker boot. */
export function assertQueueIsolation(
  envVars: NodeJS.ProcessEnv = process.env
): void {
  const config = resolveQueueConfig(envVars);
  const problem = checkQueueIsolation(config);
  if (problem) {
    throw new Error(problem);
  }
}

import { Queue, type QueueOptions } from 'bullmq';
import Redis, { type RedisOptions } from 'ioredis';
import { createHash } from 'node:crypto';
import { resolveQueueConfig } from '../config/queue-config';

// Re-exported so callers keep a single import site for queue identity.
export { PUSH_QUEUE_NAME } from '../config/queue-config';

/**
 * Deterministic per-notification-per-target job id.
 *
 * P3-B scheduling deliberately stores NO job ids in Postgres: cancel derives
 * the same id via buildPushJobId() and calls job.remove(). P3-C adds the topic
 * to the identity, so a token target and a topic target on the same app never
 * collide, and cancel still resolves every queued job from the snapshotted
 * target rows alone.
 *
 * Separator is '_', never ':'. BullMQ only tolerates ':' in a custom jobId
 * while it splits into exactly 3 segments (legacy repeatable-job shape, and
 * upstream has a TODO to reject ':' outright), so a 4-segment id throws
 * "Custom Id cannot contain :". None of ':' or '_' occur in a uuid or in the
 * hex topic digest, so the mapping stays unambiguous.
 *
 * The topic is hashed to bound the id: topic names are up to 64 chars and may
 * contain '-', '_', '.', '~', '%'.
 */
export function buildPushJobId(
  notificationId: string,
  appId: string,
  topic?: string | null
): string {
  if (!topic) {
    return `push_${notificationId}_${appId}`;
  }
  const digest = createHash('sha256').update(topic).digest('hex').slice(0, 12);
  return `push_${notificationId}_${appId}_${digest}`;
}

/**
 * `image_<id>`. The `_` separator is the same rule as `buildPushJobId` and for
 * the same reason: BullMQ only tolerates `:` inside a custom job id that has
 * exactly three segments, so a colon would silently break `job.remove()`.
 */
export function buildImageCleanupJobId(imageId: string): string {
  return `image_${imageId}`;
}

/**
 * Redis connection string for this process's queue.
 *
 * Environment-aware: tests resolve REDIS_URL_TEST (or db 1) and dev/prod use
 * REDIS_URL. See config/queue-config.ts for why the URL is not the only thing
 * that differs.
 */
export function getRedisUrl(): string {
  return resolveQueueConfig().redisUrl;
}

/**
 * BullMQ key prefix for this process's queue.
 *
 * This, not the queue name, is what keeps environments from sharing jobs.
 */
export function getQueuePrefix(): string {
  return resolveQueueConfig().prefix;
}

export function createRedisConnection(overrides: Partial<RedisOptions> = {}): Redis {
  return new Redis(getRedisUrl(), {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    ...overrides,
  });
}

let pushQueueInstance: Queue | null = null;

export function getPushQueue(options: Partial<QueueOptions> = {}): Queue {
  if (!pushQueueInstance) {
    const config = resolveQueueConfig();
    const connection = createRedisConnection();
    pushQueueInstance = new Queue(config.queueName, {
      connection,
      // Isolates this environment's jobs inside the shared Redis.
      prefix: config.prefix,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: true,
        removeOnFail: false,
      },
      ...options,
    });
  }
  return pushQueueInstance;
}

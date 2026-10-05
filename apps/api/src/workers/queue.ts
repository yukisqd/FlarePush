import { Queue, type QueueOptions } from 'bullmq';
import Redis, { type RedisOptions } from 'ioredis';
import { createHash } from 'node:crypto';

export const PUSH_QUEUE_NAME = 'push-delivery';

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

export function getRedisUrl(): string {
  return process.env.REDIS_URL || 'redis://localhost:6379';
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
    const connection = createRedisConnection();
    pushQueueInstance = new Queue(PUSH_QUEUE_NAME, {
      connection,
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

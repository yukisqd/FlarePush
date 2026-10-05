import { Queue, type QueueOptions } from 'bullmq';
import Redis, { type RedisOptions } from 'ioredis';

export const PUSH_QUEUE_NAME = 'push-delivery';

// Deterministic per-notification-per-app job id.
//
// P3-B scheduling deliberately stores NO job ids in Postgres: cancel derives
// the same id via buildPushJobId() and calls job.remove(). One BullMQ job is
// enqueued per (notificationId, appId), so the id is unique per fan-out target.
export function buildPushJobId(notificationId: string, appId: string): string {
  return `push:${notificationId}:${appId}`;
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

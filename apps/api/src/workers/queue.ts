import { Queue, type QueueOptions } from 'bullmq';
import Redis, { type RedisOptions } from 'ioredis';

export const PUSH_QUEUE_NAME = 'push-delivery';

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

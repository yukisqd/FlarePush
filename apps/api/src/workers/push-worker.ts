import { Worker, type Job } from 'bullmq';
import { getMessaging } from 'firebase-admin/messaging';
import type { App } from 'firebase-admin/app';
import { createRedisConnection } from './queue';
import { assertQueueIsolation, resolveQueueConfig } from '../config/queue-config';
import { deviceRepository, DeviceRepository } from '../repositories/device.repository';
import { notificationRepository, NotificationRepository } from '../repositories/notification.repository';
import { firebaseService, FirebaseService } from '../services/firebase.service';
import { imageCleanupProcessor, type ImageCleanupPayload } from './image-cleanup';
import {
  buildFcmMulticastPayload,
  buildTopicMessage,
  FCM_MULTICAST_LIMIT,
  type NotificationStatus,
} from '@flare/shared';

export interface PushJobPayload {
  notificationId: string;
  appId: string;
  /**
   * Delivery kind for this target. Null/undefined = all stored tokens of the
   * app (multicast chunks). A non-empty string = send to that FCM topic.
   * Snapshotted at enqueue time from the notification_targets row.
   */
  topic?: string | null;
  title: string;
  body: string;
  imageUrl?: string | null;
  data?: Record<string, string>;
}

export type MessagingGetter = (app: App) => {
  sendEachForMulticast: (message: any) => Promise<{
    successCount: number;
    failureCount: number;
    responses: Array<{
      success: boolean;
      messageId?: string;
      error?: { code?: string; message?: string };
    }>;
  }>;
  /** FCM v1 Admin send for a single topic message. */
  send: (message: any) => Promise<string>;
};

/** FCM errors that mean the stored service account is unusable. */
const CREDENTIAL_ERROR_MARKERS = [
  'auth/invalid-credential',
  'credential',
  'certificate',
  'private key',
];

function isCredentialError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return CREDENTIAL_ERROR_MARKERS.some((marker) => message.includes(marker));
}

/** Never let a PEM block reach logs or the deliveries.error jsonb column. */
function sanitizeErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  return message
    .replace(/-----BEGIN[A-Z\s_-]+-----[\s\S]+?-----END[A-Z\s_-]+-----/g, '[REDACTED_PRIVATE_KEY]')
    .slice(0, 500);
}

export class PushWorkerProcessor {
  constructor(
    private deviceRepo: DeviceRepository = deviceRepository,
    private notificationRepo: NotificationRepository = notificationRepository,
    private firebase: FirebaseService = firebaseService,
    private getMessagingClient: MessagingGetter = (app) => getMessaging(app) as any
  ) {}

  async processPushJob(payload: PushJobPayload): Promise<{
    successCount: number;
    failureCount: number;
    prunedTokensCount: number;
    skipped: boolean;
  }> {
    // Re-read status at fire time: a cancel landing after enqueue but before
    // this delayed job runs must win (NO-OP, never overwrite 'cancelled').
    const currentStatus = await this.notificationRepo.getStatus(payload.notificationId);
    if (currentStatus === null || currentStatus === 'cancelled') {
      return { successCount: 0, failureCount: 0, prunedTokensCount: 0, skipped: true };
    }
    if (currentStatus === 'scheduled') {
      await this.notificationRepo.updateStatus(payload.notificationId, 'queued');
    }

    // P3-C: a target is EITHER one FCM topic OR all stored tokens. Branch here,
    // before any device lookup, so a topic job never touches the devices table
    // and a token job never calls send() on a topic message.
    if (payload.topic && payload.topic.length > 0) {
      return await this.processTopicJob(payload);
    }

    const tokens = await this.deviceRepo.findTokensByAppId(payload.appId);

    // If no tokens registered for this application
    if (tokens.length === 0) {
      await this.notificationRepo.recordDelivery({
        notificationId: payload.notificationId,
        firebaseAppId: payload.appId,
        successCount: 0,
        failureCount: 0,
        error: { message: 'No registered device tokens for application' },
      });

      await this.checkAndUpdateOverallStatus(payload.notificationId);
      return { successCount: 0, failureCount: 0, prunedTokensCount: 0, skipped: false };
    }

    const appClient = await this.firebase.getAppClient(payload.appId);
    const messaging = this.getMessagingClient(appClient);

    let totalSuccess = 0;
    let totalFailure = 0;
    let totalPruned = 0;
    const failures: Array<{ maskedToken: string; code?: string; message?: string }> = [];

    // Chunk tokens in batches of <= 500 per FCM limits
    for (let i = 0; i < tokens.length; i += FCM_MULTICAST_LIMIT) {
      const chunk = tokens.slice(i, i + FCM_MULTICAST_LIMIT);
      const multicastMessage = buildFcmMulticastPayload({
        tokens: chunk,
        title: payload.title,
        body: payload.body,
        imageUrl: payload.imageUrl,
        data: payload.data,
      });

      const response = await messaging.sendEachForMulticast(multicastMessage);
      totalSuccess += response.successCount;
      totalFailure += response.failureCount;

      const staleTokensInChunk: string[] = [];
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          const code = resp.error?.code;
          const msg = resp.error?.message;
          failures.push({
            maskedToken: '****' + chunk[idx].slice(-6),
            code,
            message: msg,
          });

          // Identify invalid or unregistered device tokens for pruning
          if (
            code === 'messaging/invalid-registration-token' ||
            code === 'messaging/registration-token-not-registered'
          ) {
            staleTokensInChunk.push(chunk[idx]);
          }
        }
      });

      // Prune stale tokens from database
      if (staleTokensInChunk.length > 0) {
        const deletedCount = await this.deviceRepo.deleteByTokens(
          payload.appId,
          staleTokensInChunk
        );
        totalPruned += deletedCount;
      }
    }

    // Write deliveries row
    await this.notificationRepo.recordDelivery({
      notificationId: payload.notificationId,
      firebaseAppId: payload.appId,
      successCount: totalSuccess,
      failureCount: totalFailure,
      error: failures.length > 0 ? failures.slice(0, 50) : null,
    });

    await this.checkAndUpdateOverallStatus(payload.notificationId);

    return {
      successCount: totalSuccess,
      failureCount: totalFailure,
      prunedTokensCount: totalPruned,
      skipped: false,
    };
  }

  /**
   * Sends to a single FCM topic on one app. Never loads device tokens.
   *
   * FCM reports a topic send as one delivery for the topic, so a success is
   * recorded as success_count 1 / failure_count 0 and a failure as 0 / 1.
   */
  private async processTopicJob(payload: PushJobPayload): Promise<{
    successCount: number;
    failureCount: number;
    prunedTokensCount: number;
    skipped: boolean;
  }> {
    const appClient = await this.firebase.getAppClient(payload.appId);
    const messaging = this.getMessagingClient(appClient);
    const topic = payload.topic as string;

    try {
      const message = buildTopicMessage({
        topic,
        title: payload.title,
        body: payload.body,
        imageUrl: payload.imageUrl,
        data: payload.data,
      });

      await messaging.send(message);

      await this.notificationRepo.recordDelivery({
        notificationId: payload.notificationId,
        firebaseAppId: payload.appId,
        successCount: 1,
        failureCount: 0,
        error: null,
      });

      await this.checkAndUpdateOverallStatus(payload.notificationId);
      return { successCount: 1, failureCount: 0, prunedTokensCount: 0, skipped: false };
    } catch (err: unknown) {
      // A bad topic name, or any other FCM rejection, fails THIS target only.
      // The app is deactivated solely for credential errors, matching the
      // token path's policy in FirebaseService.getAppClient.
      if (isCredentialError(err)) {
        await this.firebase.deactivateForCredentialError?.(payload.appId, err);
      }

      await this.notificationRepo.recordDelivery({
        notificationId: payload.notificationId,
        firebaseAppId: payload.appId,
        successCount: 0,
        failureCount: 1,
        error: {
          kind: 'topic',
          topic,
          code:
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code: unknown }).code)
              : undefined,
          message: sanitizeErrorMessage(err),
        },
      });

      await this.checkAndUpdateOverallStatus(payload.notificationId);
      return { successCount: 0, failureCount: 1, prunedTokensCount: 0, skipped: false };
    }
  }

  private async checkAndUpdateOverallStatus(notificationId: string): Promise<void> {
    const summary = await this.notificationRepo.getDeliverySummary(notificationId);
    if (summary.deliveryCount >= summary.targetCount && summary.targetCount > 0) {
      let finalStatus: NotificationStatus = 'sent';
      if (summary.totalFailure > 0 && summary.totalSuccess === 0) {
        finalStatus = 'failed';
      } else if (summary.totalFailure > 0 && summary.totalSuccess > 0) {
        finalStatus = 'partial';
      }
      await this.notificationRepo.updateStatus(notificationId, finalStatus);
    }
  }
}

export const pushWorkerProcessor = new PushWorkerProcessor();

/**
 * One queue, two job names. A separate `image-cleanup` queue would need a
 * second Redis connection, a second worker boot and a new row in the isolation
 * contract in config/queue-config.ts — all to move single-object DELETEs that
 * finish in milliseconds.
 */
export function routeJob(job: Job<PushJobPayload | ImageCleanupPayload>): Promise<unknown> {
  return job.name === 'delete-image'
    ? imageCleanupProcessor.process(job.data as ImageCleanupPayload)
    : pushWorkerProcessor.processPushJob(job.data as PushJobPayload);
}

let workerInstance: Worker | null = null;

export function startPushWorker(): Worker {
  if (!workerInstance) {
    // Fail fast rather than silently consuming another environment's jobs. A
    // test worker on a shared prefix is the exact failure this guards: the jobs
    // would disappear into a foreign queue with no error to trace.
    assertQueueIsolation();

    const config = resolveQueueConfig();
    const connection = createRedisConnection();

    console.log(
      `[PushWorker] starting env=${config.env} queue=${config.queueName} prefix=${config.prefix}`
    );

    workerInstance = new Worker<PushJobPayload | ImageCleanupPayload>(
      config.queueName,
      async (job: Job<PushJobPayload | ImageCleanupPayload>) => {
        return await routeJob(job);
      },
      {
        connection,
        // Must match the producer's prefix or the worker will never see the
        // jobs this process enqueued.
        prefix: config.prefix,
        concurrency: 5,
      }
    );

    workerInstance.on('completed', (job) => {
      console.log(`[PushWorker] Job ${job.id} completed for app ${job.data.appId}`);
    });

    workerInstance.on('failed', (job, err) => {
      console.error(`[PushWorker] Job ${job?.id} failed:`, err);
    });
  }

  return workerInstance;
}

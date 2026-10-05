import { Queue } from 'bullmq';
import { getPushQueue } from '../workers/queue';
import {
  notificationRepository,
  NotificationRepository,
  type NotificationEntity,
  type DeliveryEntity,
} from '../repositories/notification.repository';
import { appRepository, AppRepository } from '../repositories/app.repository';
import type { CreateNotificationRequest, NotificationResponse } from '@flare/shared';

export interface NotificationDetailResponse {
  id: string;
  title: string;
  body: string;
  imageUrl?: string | null;
  data: Record<string, string>;
  status: string;
  targetAppIds: string[];
  createdAt: string;
  deliveries: Array<{
    id: string;
    appId: string;
    successCount: number;
    failureCount: number;
    error: any;
    createdAt: string;
  }>;
}

export class NotificationService {
  constructor(
    private notificationRepo: NotificationRepository = notificationRepository,
    private appRepo: AppRepository = appRepository,
    private queue: Queue = getPushQueue()
  ) {}

  async dispatchNotification(
    input: CreateNotificationRequest,
    userId: string
  ): Promise<{ notificationId: string; status: string }> {
    // 1. Validate that all target apps exist and are active
    const activeApps = await this.appRepo.findAll();
    const activeAppMap = new Map(activeApps.filter((a) => a.isActive).map((a) => [a.id, a]));

    const validAppIds: string[] = [];
    for (const appId of input.appIds) {
      if (!activeAppMap.has(appId)) {
        throw new Error(
          `Target application "${appId}" does not exist or is inactive`
        );
      }
      validAppIds.push(appId);
    }

    if (validAppIds.length === 0) {
      throw new Error('At least one active application must be selected');
    }

    // 2. Insert notification and targets into database
    const created = await this.notificationRepo.create({
      title: input.title,
      body: input.body,
      imageUrl: input.imageUrl || null,
      data: input.data || {},
      status: 'queued',
      createdBy: userId,
      targetAppIds: validAppIds,
    });

    // 3. Enqueue exactly one BullMQ job per target appId (fan-out dispatch)
    for (const appId of validAppIds) {
      await this.queue.add(
        'send-push',
        {
          notificationId: created.id,
          appId,
          title: input.title,
          body: input.body,
          imageUrl: input.imageUrl || null,
          data: input.data || {},
        },
        {
          jobId: `push_${created.id}_${appId}`,
        }
      );
    }

    // 4. Return non-blocking 202 response immediately
    return {
      notificationId: created.id,
      status: 'queued',
    };
  }

  async getNotificationDetail(id: string): Promise<any | null> {
    const item = await this.notificationRepo.findById(id);
    if (!item) return null;

    return {
      id: item.id,
      title: item.title,
      body: item.body,
      imageUrl: item.imageUrl,
      data: item.data as Record<string, string>,
      status: item.status,
      targetAppIds: item.targetAppIds,
      targetApps: item.targetApps,
      createdAt: item.createdAt.toISOString(),
      deliveries: item.deliveries.map((d) => ({
        id: d.id,
        appId: d.firebaseAppId,
        appName: d.appName,
        firebaseProjectId: d.firebaseProjectId,
        successCount: d.successCount,
        failureCount: d.failureCount,
        error: d.error,
        createdAt: d.createdAt.toISOString(),
      })),
    };
  }

  async listNotifications(options: {
    limit?: number;
    offset?: number;
  }): Promise<{ notifications: any[]; total: number }> {
    const { notifications, total } = await this.notificationRepo.findAll(options);
    return {
      notifications: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        imageUrl: n.imageUrl,
        status: n.status,
        data: n.data,
        targetAppIds: n.targetAppIds,
        targetApps: n.targetApps,
        createdAt: n.createdAt.toISOString(),
        deliveriesCount: n.deliveries.length,
        totalSuccess: n.deliveries.reduce((sum, d) => sum + d.successCount, 0),
        totalFailure: n.deliveries.reduce((sum, d) => sum + d.failureCount, 0),
      })),
      total,
    };
  }
}

export const notificationService = new NotificationService();

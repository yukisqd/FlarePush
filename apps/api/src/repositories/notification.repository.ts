import { eq, inArray, desc, count } from 'drizzle-orm';
import { db } from '../db';
import {
  notifications,
  notificationTargets,
  deliveries,
  firebaseApps,
} from '../../../../drizzle/schema';
import type { InferSelectModel } from 'drizzle-orm';

export type NotificationEntity = InferSelectModel<typeof notifications>;
export type DeliveryEntity = InferSelectModel<typeof deliveries>;

export class NotificationRepository {
  async create(data: {
    title: string;
    body: string;
    imageUrl?: string | null;
    data?: Record<string, string>;
    status?: string;
    createdBy: string;
    targetAppIds: string[];
  }): Promise<NotificationEntity & { targetAppIds: string[] }> {
    return await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(notifications)
        .values({
          title: data.title,
          body: data.body,
          imageUrl: data.imageUrl || null,
          data: data.data || {},
          status: data.status || 'queued',
          createdBy: data.createdBy,
        })
        .returning();

      if (data.targetAppIds.length > 0) {
        await tx.insert(notificationTargets).values(
          data.targetAppIds.map((appId) => ({
            notificationId: created.id,
            firebaseAppId: appId,
          }))
        );
      }

      return {
        ...created,
        targetAppIds: data.targetAppIds,
      };
    });
  }

  async findById(id: string): Promise<
    | (NotificationEntity & {
        targetAppIds: string[];
        deliveries: DeliveryEntity[];
      })
    | null
  > {
    const [notification] = await db
      .select()
      .from(notifications)
      .where(eq(notifications.id, id))
      .limit(1);

    if (!notification) return null;

    const targets = await db
      .select({ firebaseAppId: notificationTargets.firebaseAppId })
      .from(notificationTargets)
      .where(eq(notificationTargets.notificationId, id));

    const deliveryRows = await db
      .select()
      .from(deliveries)
      .where(eq(deliveries.notificationId, id));

    return {
      ...notification,
      targetAppIds: targets.map((t) => t.firebaseAppId),
      deliveries: deliveryRows,
    };
  }

  async updateStatus(id: string, status: string): Promise<void> {
    await db
      .update(notifications)
      .set({ status, updatedAt: new Date() })
      .where(eq(notifications.id, id));
  }

  async recordDelivery(data: {
    notificationId: string;
    firebaseAppId: string;
    successCount: number;
    failureCount: number;
    error?: unknown;
  }): Promise<DeliveryEntity> {
    const [row] = await db
      .insert(deliveries)
      .values({
        notificationId: data.notificationId,
        firebaseAppId: data.firebaseAppId,
        successCount: data.successCount,
        failureCount: data.failureCount,
        error: data.error ? (data.error as any) : null,
      })
      .returning();

    return row;
  }

  async getDeliverySummary(notificationId: string): Promise<{
    targetCount: number;
    deliveryCount: number;
    totalSuccess: number;
    totalFailure: number;
  }> {
    const targets = await db
      .select({ count: count() })
      .from(notificationTargets)
      .where(eq(notificationTargets.notificationId, notificationId));

    const deliveryRows = await db
      .select()
      .from(deliveries)
      .where(eq(deliveries.notificationId, notificationId));

    const totalSuccess = deliveryRows.reduce((sum, d) => sum + d.successCount, 0);
    const totalFailure = deliveryRows.reduce((sum, d) => sum + d.failureCount, 0);

    return {
      targetCount: Number(targets[0]?.count || 0),
      deliveryCount: deliveryRows.length,
      totalSuccess,
      totalFailure,
    };
  }

  async findAll(options: { limit?: number; offset?: number }): Promise<{
    notifications: (NotificationEntity & {
      targetAppIds: string[];
      deliveries: DeliveryEntity[];
    })[];
    total: number;
  }> {
    const limit = Math.min(options.limit || 20, 100);
    const offset = options.offset || 0;

    const [totalRes] = await db.select({ count: count() }).from(notifications);
    const rows = await db
      .select()
      .from(notifications)
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);

    const ids = rows.map((r) => r.id);
    if (ids.length === 0) {
      return { notifications: [], total: Number(totalRes?.count || 0) };
    }

    const allTargets = await db
      .select()
      .from(notificationTargets)
      .where(inArray(notificationTargets.notificationId, ids));

    const allDeliveries = await db
      .select()
      .from(deliveries)
      .where(inArray(deliveries.notificationId, ids));

    const populated = rows.map((r) => ({
      ...r,
      targetAppIds: allTargets
        .filter((t) => t.notificationId === r.id)
        .map((t) => t.firebaseAppId),
      deliveries: allDeliveries.filter((d) => d.notificationId === r.id),
    }));

    return {
      notifications: populated,
      total: Number(totalRes?.count || 0),
    };
  }
}

export const notificationRepository = new NotificationRepository();

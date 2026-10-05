import { eq, and, inArray, desc, count } from 'drizzle-orm';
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

export interface DeliveryWithApp {
  id: string;
  notificationId: string;
  firebaseAppId: string;
  appName: string;
  firebaseProjectId: string;
  successCount: number;
  failureCount: number;
  error: any;
  createdAt: Date;
  updatedAt: Date;
}

export interface TargetAppSummary {
  id: string;
  name: string;
  firebaseProjectId: string;
}

export class NotificationRepository {
  async create(data: {
    title: string;
    body: string;
    imageUrl?: string | null;
    data?: Record<string, string>;
    status?: string;
    sendAt?: Date | null;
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
          sendAt: data.sendAt || null,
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
        targetApps: TargetAppSummary[];
        deliveries: DeliveryWithApp[];
      })
    | null
  > {
    const [notification] = await db
      .select()
      .from(notifications)
      .where(eq(notifications.id, id))
      .limit(1);

    if (!notification) return null;

    const targetApps = await db
      .select({
        id: firebaseApps.id,
        name: firebaseApps.name,
        firebaseProjectId: firebaseApps.firebaseProjectId,
      })
      .from(notificationTargets)
      .innerJoin(firebaseApps, eq(notificationTargets.firebaseAppId, firebaseApps.id))
      .where(eq(notificationTargets.notificationId, id));

    const deliveryRows = await db
      .select({
        id: deliveries.id,
        notificationId: deliveries.notificationId,
        firebaseAppId: deliveries.firebaseAppId,
        appName: firebaseApps.name,
        firebaseProjectId: firebaseApps.firebaseProjectId,
        successCount: deliveries.successCount,
        failureCount: deliveries.failureCount,
        error: deliveries.error,
        createdAt: deliveries.createdAt,
        updatedAt: deliveries.updatedAt,
      })
      .from(deliveries)
      .innerJoin(firebaseApps, eq(deliveries.firebaseAppId, firebaseApps.id))
      .where(eq(deliveries.notificationId, id));

    return {
      ...notification,
      targetAppIds: targetApps.map((t) => t.id),
      targetApps,
      deliveries: deliveryRows,
    };
  }

  async updateStatus(id: string, status: string): Promise<void> {
    await db
      .update(notifications)
      .set({ status, updatedAt: new Date() })
      .where(eq(notifications.id, id));
  }

  // Lightweight status read for the push worker: every delayed job re-reads
  // status at fire time so a cancel that lands before firing is respected.
  async getStatus(id: string): Promise<string | null> {
    const [row] = await db
      .select({ status: notifications.status })
      .from(notifications)
      .where(eq(notifications.id, id))
      .limit(1);
    return row?.status ?? null;
  }

  // Atomic compare-and-set: only a still-scheduled notification transitions
  // to cancelled. Returns true when the transition happened, false when the
  // row is missing or already left 'scheduled' (e.g. a job fired first).
  async markCancelled(id: string): Promise<boolean> {
    const [row] = await db
      .update(notifications)
      .set({ status: 'cancelled', cancelledAt: new Date(), updatedAt: new Date() })
      .where(and(eq(notifications.id, id), eq(notifications.status, 'scheduled')))
      .returning({ id: notifications.id });
    return !!row;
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

  async findAll(options: { limit?: number; offset?: number; status?: string }): Promise<{
    notifications: (NotificationEntity & {
      targetAppIds: string[];
      targetApps: TargetAppSummary[];
      deliveries: DeliveryWithApp[];
    })[];
    total: number;
  }> {
    const limit = Math.min(options.limit || 20, 100);
    const offset = options.offset || 0;
    const statusFilter = options.status
      ? eq(notifications.status, options.status)
      : undefined;

    const [totalRes] = await db
      .select({ count: count() })
      .from(notifications)
      .where(statusFilter);
    const rows = await db
      .select()
      .from(notifications)
      .where(statusFilter)
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);

    const ids = rows.map((r) => r.id);
    if (ids.length === 0) {
      return { notifications: [], total: Number(totalRes?.count || 0) };
    }

    const allTargets = await db
      .select({
        notificationId: notificationTargets.notificationId,
        id: firebaseApps.id,
        name: firebaseApps.name,
        firebaseProjectId: firebaseApps.firebaseProjectId,
      })
      .from(notificationTargets)
      .innerJoin(firebaseApps, eq(notificationTargets.firebaseAppId, firebaseApps.id))
      .where(inArray(notificationTargets.notificationId, ids));

    const allDeliveries = await db
      .select({
        id: deliveries.id,
        notificationId: deliveries.notificationId,
        firebaseAppId: deliveries.firebaseAppId,
        appName: firebaseApps.name,
        firebaseProjectId: firebaseApps.firebaseProjectId,
        successCount: deliveries.successCount,
        failureCount: deliveries.failureCount,
        error: deliveries.error,
        createdAt: deliveries.createdAt,
        updatedAt: deliveries.updatedAt,
      })
      .from(deliveries)
      .innerJoin(firebaseApps, eq(deliveries.firebaseAppId, firebaseApps.id))
      .where(inArray(deliveries.notificationId, ids));

    const populated = rows.map((r) => {
      const targets = allTargets.filter((t) => t.notificationId === r.id);
      return {
        ...r,
        targetAppIds: targets.map((t) => t.id),
        targetApps: targets.map((t) => ({
          id: t.id,
          name: t.name,
          firebaseProjectId: t.firebaseProjectId,
        })),
        deliveries: allDeliveries.filter((d) => d.notificationId === r.id),
      };
    });

    return {
      notifications: populated,
      total: Number(totalRes?.count || 0),
    };
  }
}

export const notificationRepository = new NotificationRepository();

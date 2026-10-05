import { eq, and, sql, desc, count, inArray } from 'drizzle-orm';
import { db } from '../db';
import { devices } from '../../../../drizzle/schema';
import type { InferSelectModel } from 'drizzle-orm';

export type DeviceEntity = InferSelectModel<typeof devices>;

export interface FindDevicesFilter {
  appId: string;
  platform?: string;
  limit?: number;
  offset?: number;
}

export class DeviceRepository {
  async upsert(data: {
    firebaseAppId: string;
    token: string;
    platform: string;
    metadata?: Record<string, unknown>;
  }): Promise<{ device: DeviceEntity; isNew: boolean }> {
    const existing = await db
      .select({ id: devices.id })
      .from(devices)
      .where(
        and(
          eq(devices.firebaseAppId, data.firebaseAppId),
          eq(devices.token, data.token)
        )
      )
      .limit(1);

    const isNew = existing.length === 0;

    const [saved] = await db
      .insert(devices)
      .values({
        firebaseAppId: data.firebaseAppId,
        token: data.token,
        platform: data.platform,
        metadata: data.metadata || {},
      })
      .onConflictDoUpdate({
        target: [devices.firebaseAppId, devices.token],
        set: {
          platform: data.platform,
          lastSeen: new Date(),
          metadata: data.metadata || {},
          updatedAt: new Date(),
        },
      })
      .returning();

    return { device: saved, isNew };
  }

  async findByAppId(
    filter: FindDevicesFilter
  ): Promise<{ devices: DeviceEntity[]; total: number }> {
    const conditions = [eq(devices.firebaseAppId, filter.appId)];

    if (filter.platform) {
      conditions.push(eq(devices.platform, filter.platform));
    }

    const whereClause = and(...conditions);
    const limit = Math.min(filter.limit || 50, 100);
    const offset = filter.offset || 0;

    const [totalResult] = await db
      .select({ count: count() })
      .from(devices)
      .where(whereClause);

    const rows = await db
      .select()
      .from(devices)
      .where(whereClause)
      .orderBy(desc(devices.lastSeen))
      .limit(limit)
      .offset(offset);

    return {
      devices: rows,
      total: Number(totalResult?.count || 0),
    };
  }

  async findById(id: string): Promise<DeviceEntity | null> {
    const result = await db
      .select()
      .from(devices)
      .where(eq(devices.id, id))
      .limit(1);

    return result[0] || null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await db
      .delete(devices)
      .where(eq(devices.id, id))
      .returning({ id: devices.id });

    return result.length > 0;
  }

  async findTokensByAppId(appId: string): Promise<string[]> {
    const rows = await db
      .select({ token: devices.token })
      .from(devices)
      .where(eq(devices.firebaseAppId, appId));

    return rows.map((r) => r.token);
  }

  async deleteByTokens(appId: string, tokens: string[]): Promise<number> {
    if (tokens.length === 0) return 0;

    const result = await db
      .delete(devices)
      .where(and(eq(devices.firebaseAppId, appId), inArray(devices.token, tokens)))
      .returning({ id: devices.id });

    return result.length;
  }
}

export const deviceRepository = new DeviceRepository();

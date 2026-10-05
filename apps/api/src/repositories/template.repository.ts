import { eq, desc, count } from 'drizzle-orm';
import { db } from '../db';
import { notificationTemplates } from '../../../../drizzle/schema';
import type { InferSelectModel } from 'drizzle-orm';

export type NotificationTemplateEntity = InferSelectModel<typeof notificationTemplates>;

export interface CreateTemplateData {
  name: string;
  title: string;
  body: string;
  imageUrl?: string | null;
  data?: Record<string, string>;
  createdBy: string;
}

export interface UpdateTemplateData {
  name?: string;
  title?: string;
  body?: string;
  imageUrl?: string | null;
  data?: Record<string, string>;
}

export class TemplateRepository {
  async create(data: CreateTemplateData): Promise<NotificationTemplateEntity> {
    const [created] = await db
      .insert(notificationTemplates)
      .values({
        name: data.name,
        title: data.title,
        body: data.body,
        imageUrl: data.imageUrl || null,
        data: data.data || {},
        createdBy: data.createdBy,
      })
      .returning();

    return created;
  }

  async findById(id: string): Promise<NotificationTemplateEntity | null> {
    const [row] = await db
      .select()
      .from(notificationTemplates)
      .where(eq(notificationTemplates.id, id))
      .limit(1);

    return row || null;
  }

  async findAll(options: { limit?: number; offset?: number }): Promise<{
    templates: NotificationTemplateEntity[];
    total: number;
  }> {
    const limit = Math.min(options.limit || 20, 100);
    const offset = options.offset || 0;

    const [totalRes] = await db.select({ count: count() }).from(notificationTemplates);
    const rows = await db
      .select()
      .from(notificationTemplates)
      .orderBy(desc(notificationTemplates.createdAt))
      .limit(limit)
      .offset(offset);

    return {
      templates: rows,
      total: Number(totalRes?.count || 0),
    };
  }

  async update(id: string, data: UpdateTemplateData): Promise<NotificationTemplateEntity | null> {
    const patch: Partial<typeof notificationTemplates.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (data.name !== undefined) patch.name = data.name;
    if (data.title !== undefined) patch.title = data.title;
    if (data.body !== undefined) patch.body = data.body;
    if (data.imageUrl !== undefined) patch.imageUrl = data.imageUrl || null;
    if (data.data !== undefined) patch.data = data.data;

    const [updated] = await db
      .update(notificationTemplates)
      .set(patch)
      .where(eq(notificationTemplates.id, id))
      .returning();

    return updated || null;
  }

  async delete(id: string): Promise<boolean> {
    const deleted = await db
      .delete(notificationTemplates)
      .where(eq(notificationTemplates.id, id))
      .returning({ id: notificationTemplates.id });

    return deleted.length > 0;
  }
}

export const templateRepository = new TemplateRepository();

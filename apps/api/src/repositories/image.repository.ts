import { and, count, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import type { InferSelectModel, SQL } from 'drizzle-orm';
import { db } from '../db';
import { images } from '../../../../drizzle/schema';

export type ImageEntity = InferSelectModel<typeof images>;

export interface CreateImageData {
  key: string;
  url: string;
  contentType: string;
  sizeBytes?: number | null;
  expiresAt?: Date | null;
  pinned?: boolean;
}

export interface ImageListFilters {
  limit?: number;
  offset?: number;
  expiring?: boolean;
  pinned?: boolean;
}

const imageColumns = {
  id: images.id,
  key: images.key,
  url: images.url,
  contentType: images.contentType,
  sizeBytes: images.sizeBytes,
  expiresAt: images.expiresAt,
  pinned: images.pinned,
  createdAt: images.createdAt,
  updatedAt: images.updatedAt,
};

function buildFilter(options: ImageListFilters): SQL | undefined {
  const clauses = [
    options.expiring === true
      ? isNotNull(images.expiresAt)
      : options.expiring === false
        ? isNull(images.expiresAt)
        : undefined,
    options.pinned === undefined ? undefined : eq(images.pinned, options.pinned),
  ].filter((c): c is SQL => c !== undefined);
  return clauses.length ? and(...clauses) : undefined;
}

export class ImageRepository {
  async create(data: CreateImageData): Promise<ImageEntity> {
    const [created] = await db
      .insert(images)
      .values({
        key: data.key,
        url: data.url,
        contentType: data.contentType,
        sizeBytes: data.sizeBytes ?? null,
        expiresAt: data.expiresAt ?? null,
        pinned: data.pinned ?? false,
      })
      .returning(imageColumns);
    return created;
  }

  async findById(id: string): Promise<ImageEntity | null> {
    const [row] = await db.select(imageColumns).from(images).where(eq(images.id, id)).limit(1);
    return row ?? null;
  }

  async findByKey(key: string): Promise<ImageEntity | null> {
    const [row] = await db.select(imageColumns).from(images).where(eq(images.key, key)).limit(1);
    return row ?? null;
  }

  async findAll(options: ImageListFilters): Promise<{ images: ImageEntity[]; total: number }> {
    const limit = Math.min(options.limit || 20, 100);
    const offset = options.offset || 0;
    const filter = buildFilter(options);

    const [totalRow] = await db.select({ count: count() }).from(images).where(filter);
    const rows = await db
      .select(imageColumns)
      .from(images)
      .where(filter)
      .orderBy(desc(images.createdAt))
      .limit(limit)
      .offset(offset);

    return { images: rows, total: Number(totalRow?.count || 0) };
  }

  async createMissing(rows: CreateImageData[]): Promise<number> {
    if (rows.length === 0) return 0;
    const inserted = await db
      .insert(images)
      .values(
        rows.map((row) => ({
          key: row.key,
          url: row.url,
          contentType: row.contentType,
          sizeBytes: row.sizeBytes ?? null,
          expiresAt: row.expiresAt ?? null,
          pinned: row.pinned ?? false,
        })),
      )
      .onConflictDoNothing({ target: images.key })
      .returning({ id: images.id });
    return inserted.length;
  }

  async update(
    id: string,
    patch: { expiresAt?: Date | null; pinned?: boolean },
  ): Promise<ImageEntity | null> {
    const values: Partial<typeof images.$inferInsert> = { updatedAt: new Date() };
    if (patch.expiresAt !== undefined) values.expiresAt = patch.expiresAt;
    if (patch.pinned !== undefined) values.pinned = patch.pinned;

    const [updated] = await db
      .update(images)
      .set(values)
      .where(eq(images.id, id))
      .returning(imageColumns);
    return updated ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const deleted = await db
      .delete(images)
      .where(eq(images.id, id))
      .returning({ id: images.id });
    return deleted.length > 0;
  }
}

export const imageRepository = new ImageRepository();

import type { Queue } from 'bullmq';
import type { ImagePublic } from '@flare/shared';
import { IMAGE_EXT_BY_MIME, IMAGE_MIME } from '@flare/shared';
import {
  imageRepository,
  type ImageRepository,
  type CreateImageData,
  type ImageEntity,
  type ImageListFilters,
} from '../repositories/image.repository';
import { getPushQueue, buildImageCleanupJobId } from '../workers/queue';
import {
  BunS3Storage,
  readUploadConfig,
  type StorageDeleter,
  type StorageLister,
} from './upload.service';

export interface StorageWithPublicUrl extends StorageDeleter, StorageLister {
  publicUrl(key: string): string;
}

function toPublic(row: ImageEntity): ImagePublic {
  return {
    id: row.id,
    key: row.key,
    url: row.url,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    expiresAt: row.expiresAt ? (row.expiresAt instanceof Date ? row.expiresAt.toISOString() : String(row.expiresAt)) : null,
    pinned: row.pinned,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
  };
}

const MIME_BY_EXTENSION = new Map<string, string>(
  IMAGE_MIME.map((mime) => [IMAGE_EXT_BY_MIME[mime], mime]),
);

export type ImageRepositoryLike = Pick<
  ImageRepository,
  'create' | 'findById' | 'findByKey' | 'findAll' | 'createMissing' | 'update' | 'delete'
>;

export class ImageService {
  constructor(
    private readonly repo: ImageRepositoryLike = imageRepository,
    private readonly queue: Queue = getPushQueue(),
    private readonly storage: () => StorageWithPublicUrl = () =>
      new BunS3Storage(readUploadConfig()),
  ) {}

  private getStorage(): StorageWithPublicUrl {
    return this.storage();
  }

  private async removeCleanupJob(imageId: string): Promise<void> {
    const job = await this.queue.getJob(buildImageCleanupJobId(imageId));
    await job?.remove();
  }

  private async scheduleCleanup(imageId: string, expiresAt: Date): Promise<void> {
    await this.queue.add(
      'delete-image',
      { imageId },
      {
        jobId: buildImageCleanupJobId(imageId),
        delay: Math.max(expiresAt.getTime() - Date.now(), 0),
      },
    );
  }

  async recordUpload(input: {
    key: string;
    url: string;
    contentType: string;
    size: number;
    expiresAt?: Date | null;
  }): Promise<ImageEntity> {
    const created = await this.repo.create({
      key: input.key,
      url: input.url,
      contentType: input.contentType,
      sizeBytes: input.size,
      expiresAt: input.expiresAt ?? null,
    });
    try {
      if (created.expiresAt) await this.scheduleCleanup(created.id, created.expiresAt);
    } catch (err) {
      await this.repo.delete(created.id);
      throw err;
    }
    return created;
  }

  async listImages(options: ImageListFilters): Promise<{ images: ImagePublic[]; total: number }> {
    const { images, total } = await this.repo.findAll(options);
    return { images: images.map(toPublic), total };
  }

  async getImage(id: string): Promise<ImagePublic | null> {
    const row = await this.repo.findById(id);
    return row ? toPublic(row) : null;
  }

  async setExpiry(id: string, expiresAt: Date | null): Promise<ImagePublic | null> {
    const updated = await this.repo.update(id, { expiresAt });
    if (!updated) return null;
    await this.removeCleanupJob(id);
    if (updated.expiresAt) {
      await this.scheduleCleanup(id, updated.expiresAt);
    }
    return toPublic(updated);
  }

  async setPinned(id: string, pinned: boolean): Promise<ImagePublic | null> {
    const updated = await this.repo.update(id, { pinned });
    return updated ? toPublic(updated) : null;
  }

  async deleteImage(id: string): Promise<'missing' | 'deleted'> {
    const row = await this.repo.findById(id);
    if (!row) return 'missing';
    await this.removeCleanupJob(id);
    await this.getStorage().deleteObject(row.key);
    await this.repo.delete(id);
    return 'deleted';
  }

  async syncFromBucket(): Promise<{ imported: number; total: number }> {
    const s = this.getStorage();
    const objects = await s.listObjects();

    const rows: CreateImageData[] = [];
    for (const object of objects) {
      const ext = object.key.split('.').pop()?.toLowerCase() ?? '';
      const mime = MIME_BY_EXTENSION.get(ext);
      if (!mime || !object.key.startsWith('notifications/')) continue;
      rows.push({
        key: object.key,
        url: s.publicUrl(object.key),
        contentType: object.contentType ?? mime,
        sizeBytes: object.sizeBytes ?? null,
      });
    }

    const imported = await this.repo.createMissing(rows);
    return { imported, total: rows.length };
  }
}

export const imageService = new ImageService();

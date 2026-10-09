import type { ImageEntity } from '../repositories/image.repository';
import { imageRepository } from '../repositories/image.repository';
import {
  BunS3Storage,
  readUploadConfig,
  type StorageDeleter,
} from '../services/upload.service';

/** The `delete-image` job payload. Rides the existing push-send queue. */
export interface ImageCleanupPayload {
  imageId: string;
}

export type ImageCleanupOutcome = {
  deleted: boolean;
  skipped: boolean;
  reason?: 'missing' | 'pinned' | 'not-due';
};

type CleanupRepo = Pick<typeof imageRepository, 'findById' | 'update' | 'delete'>;

/**
 * Runs when an image's armed deadline elapses.
 *
 * The row is re-read at fire time, mirroring how PushWorkerProcessor re-reads
 * notification status: the operator may have cancelled the expiry, pinned the
 * image or deleted the row in the hours since the job was queued, and the
 * decision must be made against the row as it is NOW, not as it was when the
 * job was scheduled.
 */
export class ImageCleanupProcessor {
  constructor(
    private readonly repo: () => CleanupRepo = () => imageRepository,
    // A closure, for the same module-cycle reason as in upload.service.ts.
    private readonly deleter: () => StorageDeleter = () =>
      new BunS3Storage(readUploadConfig()),
  ) {}

  async process(payload: ImageCleanupPayload): Promise<ImageCleanupOutcome> {
    const row: ImageEntity | null = await this.repo().findById(payload.imageId);
    if (!row) return { deleted: false, skipped: true, reason: 'missing' };

    if (!row.expiresAt || row.expiresAt.getTime() > Date.now()) {
      return { deleted: false, skipped: true, reason: 'not-due' };
    }

    if (row.pinned) {
      // Clearing the deadline, not just skipping, is load-bearing: if we only
      // skipped, unpinning later would leave a deadline that has already
      // elapsed and the image would vanish on the next sync of that instant.
      await this.repo().update(row.id, { expiresAt: null });
      return { deleted: false, skipped: true, reason: 'pinned' };
    }

    // A failed S3 delete must throw so BullMQ retries it (attempts: 3,
    // exponential backoff). The row stays either way, so the manager still
    // shows the image with a deadline in the past.
    await this.deleter().deleteObject(row.key);
    await this.repo().delete(row.id);
    return { deleted: true, skipped: false };
  }
}

export const imageCleanupProcessor = new ImageCleanupProcessor();

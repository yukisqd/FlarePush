import { describe, expect, it, mock } from 'bun:test';
import { ImageCleanupProcessor, imageCleanupProcessor } from './image-cleanup';
import { buildImageCleanupJobId } from './queue';
import { routeJob, pushWorkerProcessor, PushWorkerProcessor } from './push-worker';
import type { ImageEntity, imageRepository } from '../repositories/image.repository';
import type { StorageDeleter } from '../services/upload.service';
import type { Job } from 'bullmq';

const row = (over: Partial<ImageEntity> = {}): ImageEntity => ({
  id: '44444444-4444-4444-8444-444444444444',
  key: 'notifications/44444444-4444-4444-8444-444444444444.png',
  url: 'https://cdn.example.com/flarepush/notifications/44444444.png',
  contentType: 'image/png',
  sizeBytes: 10,
  expiresAt: new Date('2020-01-01T00:00:00Z'),
  pinned: false,
  createdAt: new Date('2020-01-01T00:00:00Z'),
  updatedAt: new Date('2020-01-01T00:00:00Z'),
  ...over,
});

type CleanupRepo = Pick<typeof imageRepository, 'findById' | 'update' | 'delete'>;

function fakeRepo(initialRows: ImageEntity[]) {
  const rows = [...initialRows];
  const updates: Array<{ id: string; patch: Record<string, unknown> }> = [];
  const deletedIds: string[] = [];
  const repo: CleanupRepo = {
    findById: mock(async (id: string) => rows.find((r) => r.id === id) ?? null),
    update: mock(async (id: string, patch: Record<string, unknown>) => {
      updates.push({ id, patch });
      const r = rows.find((x) => x.id === id);
      if (!r) return null;
      Object.assign(r, patch);
      return r;
    }),
    delete: mock(async (id: string) => {
      const i = rows.findIndex((x) => x.id === id);
      if (i < 0) return false;
      rows.splice(i, 1);
      deletedIds.push(id);
      return true;
    }),
  };
  return {
    updates,
    deletedIds,
    repo,
  };
}

function fakeDeleter(fail = false) {
  const deleted: string[] = [];
  const deleter = {
    deleteObject: mock(async (key: string) => {
      if (fail) throw new Error('minio unreachable');
      deleted.push(key);
    }),
  } as unknown as StorageDeleter;
  return { deleter, deleted };
}

describe('buildImageCleanupJobId', () => {
  it('prefixes the image id and never uses a colon', () => {
    // BullMQ only tolerates ':' inside a custom id that has exactly three
    // segments, so a colon anywhere here silently breaks job removal.
    expect(buildImageCleanupJobId('abc')).toBe('image_abc');
    expect(buildImageCleanupJobId('abc')).not.toContain(':');
  });

  it('is stable, so a rescheduled expiry replaces the same job', () => {
    expect(buildImageCleanupJobId('x')).toBe(buildImageCleanupJobId('x'));
  });
});

describe('ImageCleanupProcessor', () => {
  it('deletes the object and the row when the deadline has passed', async () => {
    const testRow = row();
    const rows = [testRow];
    const f = fakeRepo(rows);
    const s = fakeDeleter();

    const outcome = await new ImageCleanupProcessor(() => f.repo, () => s.deleter).process({
      imageId: testRow.id,
    });

    expect(outcome).toEqual({ deleted: true, skipped: false });
    expect(s.deleted).toEqual(['notifications/44444444-4444-4444-8444-444444444444.png']);
    expect(f.deletedIds).toEqual([testRow.id]);
  });

  it('keeps a pinned image and CLEARS its expiry so unpinning cannot resurrect a spent deadline', async () => {
    const testRow = row({ pinned: true });
    const rows = [testRow];
    const f = fakeRepo(rows);
    const s = fakeDeleter();

    const outcome = await new ImageCleanupProcessor(() => f.repo, () => s.deleter).process({
      imageId: testRow.id,
    });

    expect(outcome).toEqual({ deleted: false, skipped: true, reason: 'pinned' });
    expect(s.deleted).toHaveLength(0);
    expect(f.deletedIds).toHaveLength(0);
    expect(f.updates).toEqual([{ id: testRow.id, patch: { expiresAt: null } }]);
  });

  it('no-ops when the row is gone, leaving the object alone', async () => {
    // `bun run db:clean` deletes rows but not objects. A job still sitting in
    // Redis when that happens must not remove an object clean left behind.
    const f = fakeRepo([]);
    const s = fakeDeleter();

    const outcome = await new ImageCleanupProcessor(() => f.repo, () => s.deleter).process({
      imageId: '00000000-0000-0000-0000-000000000000',
    });

    expect(outcome).toEqual({ deleted: false, skipped: true, reason: 'missing' });
    expect(s.deleted).toHaveLength(0);
    expect(f.deletedIds).toHaveLength(0);
  });

  it('leaves the row behind when S3 fails, so BullMQ can retry and the manager can show it', async () => {
    const testRow = row();
    const rows = [testRow];
    const f = fakeRepo(rows);
    const s = fakeDeleter(true);

    await expect(
      new ImageCleanupProcessor(() => f.repo, () => s.deleter).process({ imageId: testRow.id }),
    ).rejects.toThrow('minio unreachable');
    expect(f.deletedIds).toHaveLength(0);
  });

  it('no-ops with reason not-due when the row expiry was cleared (null) or extended to the future', async () => {
    // 1. Expiry cleared (null)
    const rowCleared = row({ expiresAt: null });
    const f1 = fakeRepo([rowCleared]);
    const s1 = fakeDeleter();
    const outcome1 = await new ImageCleanupProcessor(() => f1.repo, () => s1.deleter).process({
      imageId: rowCleared.id,
    });
    expect(outcome1).toEqual({ deleted: false, skipped: true, reason: 'not-due' });
    expect(s1.deleted).toHaveLength(0);
    expect(f1.deletedIds).toHaveLength(0);

    // 2. Expiry extended to the future
    const rowExtended = row({ expiresAt: new Date(Date.now() + 3_600_000) });
    const f2 = fakeRepo([rowExtended]);
    const s2 = fakeDeleter();
    const outcome2 = await new ImageCleanupProcessor(() => f2.repo, () => s2.deleter).process({
      imageId: rowExtended.id,
    });
    expect(outcome2).toEqual({ deleted: false, skipped: true, reason: 'not-due' });
    expect(s2.deleted).toHaveLength(0);
    expect(f2.deletedIds).toHaveLength(0);
  });
});

describe('routeJob dispatcher', () => {
  it('routes job name delete-image to image cleanup processor and other names to push worker', async () => {
    const processImageSpy = mock(async () => ({ deleted: true, skipped: false }));
    const processPushSpy = mock(async () => ({ successCount: 1, failureCount: 0, prunedTokensCount: 0, skipped: false }));

    // Temporarily replace or spy on processors
    const origProcessImage = imageCleanupProcessor.process;
    const origProcessPush = pushWorkerProcessor.processPushJob;

    imageCleanupProcessor.process = processImageSpy;
    pushWorkerProcessor.processPushJob = processPushSpy;

    try {
      const deleteJob = { name: 'delete-image', data: { imageId: '123' } } as unknown as Job;
      const pushJob = { name: 'send-push', data: { notificationId: '456' } } as unknown as Job;

      await routeJob(deleteJob);
      expect(processImageSpy).toHaveBeenCalledTimes(1);
      expect(processImageSpy).toHaveBeenCalledWith({ imageId: '123' });

      await routeJob(pushJob);
      expect(processPushSpy).toHaveBeenCalledTimes(1);
      expect(processPushSpy).toHaveBeenCalledWith({ notificationId: '456' });
    } finally {
      imageCleanupProcessor.process = origProcessImage;
      pushWorkerProcessor.processPushJob = origProcessPush;
    }
  });
});

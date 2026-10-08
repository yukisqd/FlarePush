import { describe, expect, it, beforeEach, mock } from 'bun:test';
import type { Queue } from 'bullmq';
import { ImageService } from './image.service';
import type { ImageEntity } from '../repositories/image.repository';
import type { StorageDeleter, StorageLister, StoredObject } from './upload.service';

type Row = ImageEntity;

const row = (over: Partial<Row> = {}): Row => ({
  id: '11111111-1111-4111-8111-111111111111',
  key: 'notifications/11111111-1111-4111-8111-111111111111.png',
  url: 'https://cdn.example.com/flarepush/notifications/11111111.png',
  contentType: 'image/png',
  sizeBytes: 100,
  expiresAt: null,
  pinned: false,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...over,
});

function fakeRepo(initial: Row[] = []) {
  const rows = [...initial];
  const deletedIds: string[] = [];
  const updates: Array<{ id: string; patch: Record<string, unknown> }> = [];
  const repo = {
    create: mock(async (data: any) => {
      const created = row({
        ...data,
        id: `22222222-2222-4222-8222-00000000000${rows.length}`,
        expiresAt: data.expiresAt ?? null,
        pinned: data.pinned ?? false,
        sizeBytes: data.sizeBytes ?? null,
      });
      rows.push(created);
      return created;
    }),
    findById: mock(async (id: string) => rows.find((r) => r.id === id) ?? null),
    findByKey: mock(async (key: string) => rows.find((r) => r.key === key) ?? null),
    findAll: mock(async (o: any) => ({
      images: rows.slice(o.offset || 0, (o.offset || 0) + (o.limit || 20)),
      total: rows.length,
    })),
    createMissing: mock(async (incoming: any[]) => {
      let inserted = 0;
      for (const item of incoming) {
        if (rows.some((r) => r.key === item.key)) continue;
        rows.push(row({ ...item, id: `33333333-3333-4333-8333-00000000000${inserted}` }));
        inserted++;
      }
      return inserted;
    }),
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
  return { repo, rows, deletedIds, updates };
}

function fakeQueue() {
  const added: Array<{ name: string; data: any; opts: any }> = [];
  const removed: string[] = [];
  const jobs = new Map<string, any>();
  const queue = {
    add: mock(async (name: string, data: any, opts: any) => {
      added.push({ name, data, opts });
      jobs.set(opts.jobId, { id: opts.jobId, remove: async () => { jobs.delete(opts.jobId); removed.push(opts.jobId); } });
      return { id: opts.jobId };
    }),
    getJob: mock(async (id: string) => jobs.get(id) ?? null),
  } as unknown as Queue;
  return { queue, added, removed, jobs };
}

function fakeStorage(objects: StoredObject[] = []) {
  const deleted: string[] = [];
  const storage = {
    deleteObject: mock(async (key: string) => { deleted.push(key); }),
    listObjects: mock(async () => objects),
  } as unknown as StorageDeleter & StorageLister;
  return { storage, deleted };
}

describe('ImageService', () => {
  let repoF: ReturnType<typeof fakeRepo>;
  let q: ReturnType<typeof fakeQueue>;

  beforeEach(() => {
    repoF = fakeRepo();
    q = fakeQueue();
  });

  const service = (storage = fakeStorage()) =>
    new ImageService(repoF.repo as any, q.queue, storage.storage);

  it('recordUpload with no expiry stores no deadline and queues no job', async () => {
    await service().recordUpload({ key: 'k1', url: 'https://x/y', contentType: 'image/png', size: 10 });
    expect(q.added).toHaveLength(0);
    expect(repoF.rows[0].expiresAt).toBeNull();
  });

  it('recordUpload with an expiry queues exactly one delete-image job keyed on the image id', async () => {
    const expiresAt = new Date(Date.now() + 3_600_000);
    const created = await service().recordUpload({
      key: 'k1', url: 'https://x/y', contentType: 'image/png', size: 10, expiresAt,
    });
    expect(q.added).toHaveLength(1);
    expect(q.added[0].name).toBe('delete-image');
    expect(q.added[0].opts.jobId).toBe(`image_${created.id}`);
    expect(q.added[0].data).toEqual({ imageId: created.id });
    expect(q.added[0].opts.delay).toBeGreaterThan(0);
  });

  it('a deadline already in the past schedules with delay 0, not a negative delay', async () => {
    const created = await service().recordUpload({
      key: 'k1', url: 'https://x/y', contentType: 'image/png', size: 10,
      expiresAt: new Date(Date.now() - 5_000),
    });
    expect(created.expiresAt).toBeInstanceOf(Date);
    expect(q.added[0].opts.delay).toBe(0);
  });

  it('setExpiry to null clears the column and removes the job', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date(Date.now() + 60_000) })]);
    await q.queue.add('delete-image', {}, { jobId: `image_${repoF.rows[0].id}` });
    expect(q.added).toHaveLength(1);

    const updated = await service().setExpiry(repoF.rows[0].id, null);
    expect(updated?.expiresAt).toBeNull();
    expect(q.removed).toEqual([`image_${repoF.rows[0].id}`]);
  });

  it('setExpiry to a new value removes the old job before adding the new one', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date(Date.now() + 60_000) })]);
    await q.queue.add('delete-image', {}, { jobId: `image_${repoF.rows[0].id}` });
    const initialAddedCount = q.added.length;

    await service().setExpiry(repoF.rows[0].id, new Date(Date.now() + 7_200_000));
    expect(q.removed).toEqual([`image_${repoF.rows[0].id}`]);
    // 1 removed, new one added (total added calls becomes initialAddedCount + 1)
    expect(q.added).toHaveLength(initialAddedCount + 1);
    expect(q.added[q.added.length - 1].opts.jobId).toBe(`image_${repoF.rows[0].id}`);
  });

  it('removing a job that is already gone is not an error', async () => {
    repoF = fakeRepo([row()]);
    q = fakeQueue();
    await expect(service().setExpiry(repoF.rows[0].id, new Date(Date.now() + 3_600_000))).resolves.toBeDefined();
  });

  it('setExpiry on an unknown id returns null and touches neither rows nor the queue', async () => {
    expect(await service().setExpiry('00000000-0000-0000-0000-000000000000', null)).toBeNull();
    expect(q.removed).toHaveLength(0);
    expect(q.added).toHaveLength(0);
  });

  it('setPinned updates only the flag', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date('2030-01-01T00:00:00Z') })]);
    const updated = await service().setPinned(repoF.rows[0].id, true);
    expect(updated?.pinned).toBe(true);
    expect(updated?.expiresAt).toBe('2030-01-01T00:00:00.000Z');
    expect(q.added).toHaveLength(0);
    expect(q.removed).toHaveLength(0);
  });

  it('deleteImage removes the job, then the object, then the row', async () => {
    const r = row({ expiresAt: new Date(Date.now() + 60_000) });
    repoF = fakeRepo([r]);
    q = fakeQueue();
    await q.queue.add('delete-image', {}, { jobId: `image_${r.id}` });
    const storage = fakeStorage();

    const result = await service(storage).deleteImage(r.id);
    expect(result).toBe('deleted');
    expect(q.removed).toEqual([`image_${r.id}`]);
    expect(storage.deleted).toEqual([r.key]);
    expect(repoF.rows).toHaveLength(0);
  });

  it('deleteImage deletes a pinned image too', async () => {
    repoF = fakeRepo([row({ pinned: true })]);
    q = fakeQueue();
    const storage = fakeStorage();
    expect(await service(storage).deleteImage(repoF.rows[0].id)).toBe('deleted');
    expect(storage.deleted).toHaveLength(1);
  });

  it('deleteImage on an unknown id is missing and deletes no object', async () => {
    const storage = fakeStorage();
    expect(await service(storage).deleteImage('00000000-0000-0000-0000-000000000000')).toBe('missing');
    expect(storage.deleted).toHaveLength(0);
  });

  it('syncFromBucket imports unknown keys as unmanaged and skips known ones', async () => {
    const known = row({ key: 'notifications/known.png', pinned: true, expiresAt: new Date('2030-01-01T00:00:00Z') });
    repoF = fakeRepo([known]);
    const storage = fakeStorage([
      { key: 'notifications/known.png', sizeBytes: 10, contentType: 'image/png' },
      { key: 'notifications/fresh.png', sizeBytes: 20, contentType: 'image/png' },
      { key: 'notifications/other.jpg', sizeBytes: 30, contentType: 'image/jpeg' },
    ]);

    const result = await service(storage).syncFromBucket();
    expect(result.imported).toBe(2);
    expect(result.total).toBe(3);
    const fresh = repoF.rows.find((r) => r.key === 'notifications/fresh.png');
    expect(fresh?.expiresAt).toBeNull();
    expect(fresh?.pinned).toBe(false);
    expect(fresh?.url).toStartWith('https://');
    expect(repoF.rows.find((r) => r.key === known.key)?.pinned).toBe(true);
  });

  it('syncFromBucket derives the content type from the key extension when S3 does not report one', async () => {
    repoF = fakeRepo();
    const storage = fakeStorage([{ key: 'notifications/a.webp', sizeBytes: 10, contentType: null }]);
    await service(storage).syncFromBucket();
    expect(repoF.rows[0].contentType).toBe('image/webp');
  });

  it('syncFromBucket twice imports nothing the second time', async () => {
    repoF = fakeRepo();
    const storage = fakeStorage([
      { key: 'notifications/a.png', sizeBytes: 10, contentType: 'image/png' },
      { key: 'notifications/b.png', sizeBytes: 10, contentType: 'image/png' },
    ]);
    expect((await service(storage).syncFromBucket()).imported).toBe(2);
    expect((await service(storage).syncFromBucket()).imported).toBe(0);
    expect(repoF.rows).toHaveLength(2);
  });

  it('syncFromBucket skips MinIO placeholder keys that are not images', async () => {
    repoF = fakeRepo();
    const storage = fakeStorage([
      { key: 'minio.sys/config.json', sizeBytes: 10, contentType: 'application/json' },
      { key: 'notifications/a.png', sizeBytes: 10, contentType: 'image/png' },
    ]);
    const result = await service(storage).syncFromBucket();
    expect(result.total).toBe(1);
    expect(result.imported).toBe(1);
  });

  it('listImages and getImage serialise dates to ISO strings', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date('2030-01-01T00:00:00Z') })]);
    const { images: list } = await service().listImages({ limit: 10 });
    expect(list[0].expiresAt).toBe('2030-01-01T00:00:00.000Z');
    expect(list[0].createdAt).toBe('2026-01-01T00:00:00.000Z');
    const one = await service().getImage(repoF.rows[0].id);
    expect(one?.sizeBytes).toBe(100);
    expect(await service().getImage('00000000-0000-0000-0000-000000000000')).toBeNull();
  });
});

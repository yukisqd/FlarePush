import { describe, expect, it, beforeEach, mock } from 'bun:test';
import type { Queue, Job } from 'bullmq';
import { ImageService, type StorageWithPublicUrl, type ImageRepositoryLike } from './image.service';
import type { ImageEntity, ImageListFilters, CreateImageData } from '../repositories/image.repository';
import type { StoredObject } from './upload.service';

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
  const repo: ImageRepositoryLike = {
    create: mock(async (data: CreateImageData & { expiresAt?: Date | null; pinned?: boolean; sizeBytes?: number | null }) => {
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
    findById: mock(async (id: string): Promise<Row | null> => rows.find((r) => r.id === id) ?? null),
    findByKey: mock(async (key: string): Promise<Row | null> => rows.find((r) => r.key === key) ?? null),
    findAll: mock(async (o: ImageListFilters) => ({
      images: rows.slice(o.offset || 0, (o.offset || 0) + (o.limit || 20)),
      total: rows.length,
    })),
    createMissing: mock(async (incoming: CreateImageData[]) => {
      let inserted = 0;
      for (const item of incoming) {
        if (rows.some((r) => r.key === item.key)) continue;
        rows.push(row({ ...item, id: `33333333-3333-4333-8333-00000000000${inserted}` }));
        inserted++;
      }
      return inserted;
    }),
    update: mock(async (id: string, patch: Record<string, unknown>): Promise<Row | null> => {
      updates.push({ id, patch });
      const r = rows.find((x) => x.id === id);
      if (!r) return null;
      Object.assign(r, patch);
      return r;
    }),
    delete: mock(async (id: string): Promise<boolean> => {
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
  const operations: Array<{ op: 'add' | 'remove' | 'getJob'; jobId: string; delay?: number }> = [];
  const jobs = new Map<string, { id: string; delay: number; remove: () => Promise<void> }>();

  const queue = {
    add: mock(async (name: string, data: { imageId: string }, opts: { jobId: string; delay: number }) => {
      operations.push({ op: 'add', jobId: opts.jobId, delay: opts.delay });
      if (jobs.has(opts.jobId)) {
        return { id: opts.jobId };
      }
      jobs.set(opts.jobId, {
        id: opts.jobId,
        delay: opts.delay,
        remove: async () => {
          operations.push({ op: 'remove', jobId: opts.jobId });
          jobs.delete(opts.jobId);
        },
      });
      return { id: opts.jobId };
    }),
    getJob: mock(async (id: string): Promise<Job | null> => {
      operations.push({ op: 'getJob', jobId: id });
      const j = jobs.get(id);
      if (!j) return null;
      return {
        id: j.id,
        data: { delay: j.delay },
        remove: async () => {
          operations.push({ op: 'remove', jobId: id });
          jobs.delete(id);
        },
      } as unknown as Job;
    }),
  } as unknown as Queue;

  return { queue, operations, jobs };
}

function fakeStorage(objects: StoredObject[] = []): StorageWithPublicUrl & { deleted: string[] } {
  const deleted: string[] = [];
  return {
    deleteObject: mock(async (key: string) => { deleted.push(key); }),
    listObjects: mock(async () => objects),
    publicUrl: (key: string) => `https://cdn.storage.example.com/flarepush/${key}`,
    deleted,
  };
}

describe('ImageService', () => {
  let repoF: ReturnType<typeof fakeRepo>;
  let q: ReturnType<typeof fakeQueue>;

  beforeEach(() => {
    repoF = fakeRepo();
    q = fakeQueue();
  });

  const service = (storage = fakeStorage()) =>
    new ImageService(repoF.repo, q.queue, () => storage);

  it('recordUpload with no expiry stores no deadline and queues no job', async () => {
    await service().recordUpload({ key: 'k1', url: 'https://x/y', contentType: 'image/png', size: 10 });
    expect(q.operations.filter(o => o.op === 'add')).toHaveLength(0);
    expect(repoF.rows[0].expiresAt).toBeNull();
  });

  it('recordUpload removes the DB row if scheduling throws', async () => {
    const failingQueue = {
      add: mock(async () => {
        throw new Error('Redis down');
      }),
    } as unknown as Queue;

    const svc = new ImageService(repoF.repo, failingQueue, () => fakeStorage());
    
    await expect(
      svc.recordUpload({
        key: 'k-fail',
        url: 'https://x/y',
        contentType: 'image/png',
        size: 10,
        expiresAt: new Date(Date.now() + 60_000),
      }),
    ).rejects.toThrow('Redis down');

    expect(repoF.rows).toHaveLength(0);
  });

  it('recordUpload with an expiry queues exactly one delete-image job keyed on the image id', async () => {
    const expiresAt = new Date(Date.now() + 3_600_000);
    const created = await service().recordUpload({
      key: 'k1', url: 'https://x/y', contentType: 'image/png', size: 10, expiresAt,
    });
    const adds = q.operations.filter(o => o.op === 'add');
    expect(adds).toHaveLength(1);
    expect(adds[0].jobId).toBe(`image_${created.id}`);
    expect(adds[0].delay).toBeGreaterThan(0);
  });

  it('a deadline already in the past schedules with delay 0, not a negative delay', async () => {
    await service().recordUpload({
      key: 'k1', url: 'https://x/y', contentType: 'image/png', size: 10,
      expiresAt: new Date(Date.now() - 5_000),
    });
    const adds = q.operations.filter(o => o.op === 'add');
    expect(adds[0].delay).toBe(0);
  });

  it('setExpiry to null clears the column and removes the job', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date(Date.now() + 60_000) })]);
    await q.queue.add('delete-image', { imageId: repoF.rows[0].id }, { jobId: `image_${repoF.rows[0].id}`, delay: 60000 });
    q.operations.length = 0;

    const updated = await service().setExpiry(repoF.rows[0].id, null);
    expect(updated?.expiresAt).toBeNull();
    const ops = q.operations.map(o => o.op);
    expect(ops).toEqual(['getJob', 'remove']);
  });

  it('setExpiry to a new value removes the old job before adding the new one with provable sequence', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date(Date.now() + 60_000) })]);
    await q.queue.add('delete-image', { imageId: repoF.rows[0].id }, { jobId: `image_${repoF.rows[0].id}`, delay: 60000 });
    q.operations.length = 0;

    await service().setExpiry(repoF.rows[0].id, new Date(Date.now() + 7_200_000));
    
    const ops = q.operations.map(o => o.op);
    expect(ops).toEqual(['getJob', 'remove', 'add']);
    
    const j = await q.queue.getJob(`image_${repoF.rows[0].id}`);
    expect(j?.data.delay).toBeGreaterThan(3_600_000);
  });

  it('setExpiry on an unknown id returns null and touches neither rows nor the queue', async () => {
    expect(await service().setExpiry('00000000-0000-0000-0000-000000000000', null)).toBeNull();
    expect(q.operations).toHaveLength(0);
  });

  it('setPinned updates only the flag', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date('2030-01-01T00:00:00.000Z') })]);
    const updated = await service().setPinned(repoF.rows[0].id, true);
    expect(updated?.pinned).toBe(true);
    expect(updated?.expiresAt).toBe(new Date('2030-01-01T00:00:00Z').toISOString());
    expect(q.operations).toHaveLength(0);
  });

  it('deleteImage removes the job, then the object, then the row', async () => {
    const r = row({ expiresAt: new Date(Date.now() + 60_000) });
    repoF = fakeRepo([r]);
    await q.queue.add('delete-image', { imageId: r.id }, { jobId: `image_${r.id}`, delay: 60000 });
    const storage = fakeStorage();

    const result = await service(storage).deleteImage(r.id);
    expect(result).toBe('deleted');
    const ops = q.operations.map(o => o.op);
    expect(ops).toContain('remove');
    expect(storage.deleted).toEqual([r.key]);
    expect(repoF.rows).toHaveLength(0);
  });

  it('deleteImage deletes a pinned image too', async () => {
    repoF = fakeRepo([row({ pinned: true })]);
    const storage = fakeStorage();
    expect(await service(storage).deleteImage(repoF.rows[0].id)).toBe('deleted');
    expect(storage.deleted).toHaveLength(1);
  });

  it('deleteImage on an unknown id is missing and deletes no object', async () => {
    const storage = fakeStorage();
    expect(await service(storage).deleteImage('00000000-0000-0000-0000-000000000000')).toBe('missing');
    expect(storage.deleted).toHaveLength(0);
  });

  it('syncFromBucket imports unknown keys as unmanaged and skips known ones and derives publicUrl from storage seam', async () => {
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
    expect(fresh?.url).toBe('https://cdn.storage.example.com/flarepush/notifications/fresh.png');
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

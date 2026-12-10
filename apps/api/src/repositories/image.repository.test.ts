import { describe, expect, it, afterAll } from 'bun:test';
import { inArray } from 'drizzle-orm';
import { db, images } from '../db';
import { imageRepository } from './image.repository';
import type { ImageEntity } from './image.repository';

const rows: string[] = [];
const base = () => `notifications/repo-${Date.now()}-${rows.length}-${Math.random().toString(36).slice(2, 8)}`;

async function seed(over: Partial<Parameters<typeof imageRepository.create>[0]> = {}) {
  const key = base();
  const created = await imageRepository.create({
    key,
    url: `https://cdn.example.com/flarepush/${key}`,
    contentType: 'image/png',
    sizeBytes: 100,
    ...over,
  });
  rows.push(created.id);
  return created;
}

describe('ImageRepository', () => {
  afterAll(async () => {
    if (rows.length) await db.delete(images).where(inArray(images.id, rows));
  });

  it('defaults to unpinned with no expiry', async () => {
    const row = await seed();
    expect(row.pinned).toBe(false);
    expect(row.expiresAt).toBeNull();
    expect(row.key).toStartWith('notifications/');
  });

  it('finds by id and key, because adoption only knows keys', async () => {
    const row = await seed();
    const foundById = await imageRepository.findById(row.id);
    expect(foundById?.id).toBe(row.id);
    expect(await imageRepository.findById('00000000-0000-0000-0000-000000000000')).toBeNull();

    expect((await imageRepository.findByKey(row.key))?.id).toBe(row.id);
    expect(await imageRepository.findByKey('notifications/nope.png')).toBeNull();
  });

  it('createMissing inserts unknown keys and skips known ones', async () => {
    const known = await seed();
    const fresh = base();
    const inserted = await imageRepository.createMissing([
      { key: known.key, url: known.url, contentType: 'image/png' },
      { key: fresh, url: `https://cdn.example.com/flarepush/${fresh}`, contentType: 'image/jpeg', sizeBytes: 7 },
    ]);
    expect(inserted).toBe(1);
    const adopted = await imageRepository.findByKey(fresh);
    expect(adopted).not.toBeNull();
    if (adopted) {
      rows.push(adopted.id);
      expect(adopted.contentType).toBe('image/jpeg');
      expect(adopted.expiresAt).toBeNull();
      expect(adopted.pinned).toBe(false);
    }
  });

  it('createMissing with an empty list is a no-op', async () => {
    expect(await imageRepository.createMissing([])).toBe(0);
  });

  it('update clears an expiry with an explicit null', async () => {
    const row = await seed({ expiresAt: new Date('2030-01-01T00:00:00Z') });
    const cleared = await imageRepository.update(row.id, { expiresAt: null });
    expect(cleared?.expiresAt).toBeNull();
  });

  it('update touches pinned without touching expiresAt', async () => {
    const exp = new Date('2030-01-01T00:00:00Z');
    const row = await seed({ expiresAt: exp });
    const pinned = await imageRepository.update(row.id, { pinned: true });
    expect(pinned?.pinned).toBe(true);
    expect(pinned?.expiresAt?.toISOString()).toBe(exp.toISOString());
  });

  it('update of an unknown id returns null', async () => {
    expect(await imageRepository.update('00000000-0000-0000-0000-000000000000', { pinned: true })).toBeNull();
  });

  it('delete reports whether a row went away', async () => {
    const row = await seed();
    expect(await imageRepository.delete(row.id)).toBe(true);
    expect(await imageRepository.delete(row.id)).toBe(false);
  });

  it('findAll applies expiring and pinned filters, and count agrees', async () => {
    const expiring = await seed({ expiresAt: new Date('2030-01-01T00:00:00Z'), pinned: true });
    await seed({ pinned: true });
    const unexpiring = await seed();

    const expiringOnly = await imageRepository.findAll({ expiring: true, limit: 100 });
    expect(expiringOnly.images.map((i) => i.id)).toContain(expiring.id);
    expect(expiringOnly.total).toBe(expiringOnly.images.length);

    const pinnedOnly = await imageRepository.findAll({ pinned: true, limit: 100 });
    expect(pinnedOnly.images.every((i) => i.pinned)).toBe(true);

    const unfiltered = await imageRepository.findAll({ expiring: false, limit: 100 });
    expect(unfiltered.images.map((i) => i.id)).toContain(unexpiring.id);
    expect(unfiltered.images.map((i) => i.id)).toContain(expiring.id);
  });

  it('clamps limit to 100 and defaults offset to 0', async () => {
    for (let i = 0; i < 3; i++) await seed();
    const page = await imageRepository.findAll({ limit: 500 });
    expect(page.images.length).toBeLessThanOrEqual(100);
    const second = await imageRepository.findAll({ limit: 2, offset: 2 });
    expect(second.images).toHaveLength(2);
  });

  it('orders newest first', async () => {
    const older = await seed();
    await new Promise((r) => setTimeout(r, 5));
    const newer = await seed();
    const page = await imageRepository.findAll({ limit: 100 });
    const ids: string[] = page.images.map((i: ImageEntity) => i.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
  });
});

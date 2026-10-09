import { describe, expect, it, beforeAll, afterAll } from 'bun:test';
import { app } from '../index';
import { db, users, images } from '../db';
import { imageRepository } from '../repositories/image.repository';
import { eq, inArray } from 'drizzle-orm';

const adminEmail = 'image-admin@flarepush.internal';
const adminPassword = 'AdminPassword123!';
let authToken = '';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${authToken}`,
});

const call = (path: string, init: RequestInit = {}) =>
  app.handle(new Request(`http://localhost/api/v1${path}`, init));

const createdIds: string[] = [];

beforeAll(async () => {
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, adminEmail));
  if (existing.length === 0) {
    const hash = await Bun.password.hash(adminPassword);
    await db.insert(users).values({ email: adminEmail, passwordHash: hash, role: 'admin' });
  }
  const res = await call('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: adminEmail, password: adminPassword }),
  });
  authToken = (await res.json()).token;
});

afterAll(async () => {
  if (createdIds.length > 0) {
    await db.delete(images).where(inArray(images.id, createdIds));
  }
  // NO `pool.end()` here — see Task 3.
});

describe('GET /api/v1/images', () => {
  it('is 401 without a token', async () => {
    const res = await call('/images');
    expect(res.status).toBe(401);
  });

  it('lists images with a total and respects limit, offset and expiring filter', async () => {
    const now = Date.now();
    const img1 = await imageRepository.create({
      key: `notifications/list-1-${now}.png`,
      url: 'https://cdn.example.com/flarepush/list-1.png',
      contentType: 'image/png',
      sizeBytes: 10,
      expiresAt: new Date(Date.now() + 86400000),
    });
    const img2 = await imageRepository.create({
      key: `notifications/list-2-${now}.png`,
      url: 'https://cdn.example.com/flarepush/list-2.png',
      contentType: 'image/png',
      sizeBytes: 20,
    });
    createdIds.push(img1.id, img2.id);

    // limit & offset
    const resLimited = await call('/images?limit=1&offset=0', { headers: authHeaders() });
    expect(resLimited.status).toBe(200);
    const bodyLimited = await resLimited.json();
    expect(bodyLimited.images.length).toBe(1);
    expect(typeof bodyLimited.total).toBe('number');
    expect(bodyLimited.total).toBeGreaterThanOrEqual(2);

    // expiring=true returns only expiring images
    const resExpiring = await call('/images?expiring=true', { headers: authHeaders() });
    expect(resExpiring.status).toBe(200);
    const bodyExpiring = await resExpiring.json();
    expect(bodyExpiring.images.every((i: { expiresAt: string | null }) => i.expiresAt !== null)).toBe(true);
    expect(bodyExpiring.images.some((i: { id: string }) => i.id === img1.id)).toBe(true);
    expect(bodyExpiring.images.some((i: { id: string }) => i.id === img2.id)).toBe(false);

    // expiring=false / absent / other remains unfiltered
    const resUnfiltered = await call('/images?expiring=false', { headers: authHeaders() });
    expect(resUnfiltered.status).toBe(200);
    const bodyUnfiltered = await resUnfiltered.json();
    expect(bodyUnfiltered.images.length).toBeGreaterThanOrEqual(2);
  });
});

describe('POST/PATCH/DELETE /api/v1/images', () => {
  it('creates through the repository, then finds, patches and deletes it', async () => {
    const created = await imageRepository.create({
      key: `notifications/routes-${Date.now()}.png`,
      url: 'https://cdn.example.com/flarepush/routes.png',
      contentType: 'image/png',
      sizeBytes: 12,
    });
    createdIds.push(created.id);

    const got = await call(`/images/${created.id}`, { headers: authHeaders() });
    expect(got.status).toBe(200);
    expect((await got.json()).image.key).toBe(created.key);

    const patched = await call(`/images/${created.id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ pinned: true }),
    });
    expect(patched.status).toBe(200);
    expect((await patched.json()).image.pinned).toBe(true);

    const removed = await call(`/images/${created.id}`, { method: 'DELETE', headers: authHeaders() });
    expect(removed.status).toBe(200);
    expect((await removed.json()).deleted).toBe(true);
  });

  it('404s on an unknown id for GET, PATCH and DELETE', async () => {
    const missing = '00000000-0000-0000-0000-000000000000';
    for (const init of [
      { headers: authHeaders() },
      { method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ pinned: false }) },
      { method: 'DELETE', headers: authHeaders() },
    ]) {
      const res = await call(`/images/${missing}`, init);
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error.code).toBe('NOT_FOUND');
    }
  });

  it('422s on a non-uuid id', async () => {
    const res = await call('/images/not-a-uuid', { headers: authHeaders() });
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('422s a malformed expiresAt, a non-boolean pinned and an empty body', async () => {
    const created = await imageRepository.create({
      key: `notifications/routes-bad-${Date.now()}.png`,
      url: 'https://cdn.example.com/flarepush/routes-bad.png',
      contentType: 'image/png',
    });
    createdIds.push(created.id);

    for (const body of [{ expiresAt: 'tomorrow' }, { pinned: 'yes' }, {}]) {
      const res = await call(`/images/${created.id}`, {
        method: 'PATCH', headers: authHeaders(), body: JSON.stringify(body),
      });
      expect(res.status).toBe(422);
      expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('422s an unknown field so a mis-cased expiresat is not silently ignored', async () => {
    const created = await imageRepository.create({
      key: `notifications/routes-typo-${Date.now()}.png`,
      url: 'https://cdn.example.com/flarepush/routes-typo.png',
      contentType: 'image/png',
    });
    createdIds.push(created.id);
    const res = await call(`/images/${created.id}`, {
      method: 'PATCH', headers: authHeaders(),
      body: JSON.stringify({ expiresat: '2030-01-01T00:00:00.000Z' }),
    });
    expect(res.status).toBe(422);
  });

  it('clears an expiry with an explicit null', async () => {
    const created = await imageRepository.create({
      key: `notifications/routes-clear-${Date.now()}.png`,
      url: 'https://cdn.example.com/flarepush/routes-clear.png',
      contentType: 'image/png',
      expiresAt: new Date('2030-01-01T00:00:00Z'),
    });
    createdIds.push(created.id);
    const res = await call(`/images/${created.id}`, {
      method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ expiresAt: null }),
    });
    expect(res.status).toBe(200);
    expect((await res.json()).image.expiresAt).toBeNull();
  });

  it('401s POST /images/sync without a token', async () => {
    const res = await call('/images/sync', { method: 'POST' });
    expect(res.status).toBe(401);
  });
});

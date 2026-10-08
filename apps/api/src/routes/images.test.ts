import { describe, expect, it, beforeAll, afterAll } from 'bun:test';
import { app } from '../index';
import { db, users, images } from '../db';
import { imageRepository } from '../repositories/image.repository';
import { eq } from 'drizzle-orm';

const adminEmail = 'image-admin@flarepush.internal';
const adminPassword = 'AdminPassword123!';
let authToken = '';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${authToken}`,
});

const call = (path: string, init: RequestInit = {}) =>
  app.handle(new Request(`http://localhost/api/v1${path}`, init));

let createdId = '';

beforeAll(async () => {
  const existing = await db.select().from(users).where(eq(users.email, adminEmail));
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
  if (createdId) await db.delete(images).where(eq(images.id, createdId));
  // NO `pool.end()` here — see Task 3.
});

describe('GET /api/v1/images', () => {
  it('is 401 without a token', async () => {
    const res = await call('/images');
    expect(res.status).toBe(401);
  });

  it('lists images with a total', async () => {
    const res = await call('/images?limit=5', { headers: authHeaders() });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.images)).toBe(true);
    expect(typeof body.total).toBe('number');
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
    createdId = created.id;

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
    createdId = '';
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
    createdId = created.id;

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
    createdId = created.id;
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
    createdId = created.id;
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

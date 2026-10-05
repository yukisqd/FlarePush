import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../index';
import { db, users, firebaseApps } from '../db';
import { eq } from 'drizzle-orm';

describe('Notification Routes (Integration)', () => {
  const adminEmail = 'notif-admin@flarepush.internal';
  const adminPassword = 'AdminPassword123!';
  let authToken = '';
  let app1Id = '';
  let app2Id = '';

  beforeAll(async () => {
    // 1. Ensure admin user exists and get token
    const existing = await db.select().from(users).where(eq(users.email, adminEmail));
    if (existing.length === 0) {
      const hash = await Bun.password.hash(adminPassword);
      await db.insert(users).values({
        email: adminEmail,
        passwordHash: hash,
        role: 'admin',
      });
    }

    const loginRes = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      })
    );
    const loginJson = await loginRes.json();
    authToken = loginJson.token;

    // 2. Ensure 2 active Firebase apps exist
    const [app1] = await db
      .insert(firebaseApps)
      .values({
        name: 'Multi-App Target 1',
        firebaseProjectId: `multi-proj-1-${Date.now()}`,
        credentialsEncrypted: 'mock:enc:data1',
        isActive: true,
      })
      .returning();
    app1Id = app1.id;

    const [app2] = await db
      .insert(firebaseApps)
      .values({
        name: 'Multi-App Target 2',
        firebaseProjectId: `multi-proj-2-${Date.now()}`,
        credentialsEncrypted: 'mock:enc:data2',
        isActive: true,
      })
      .returning();
    app2Id = app2.id;
  });

  it('POST /api/v1/notifications - rejects unauthenticated requests with 401', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Hello',
          body: 'World',
          appIds: [app1Id],
        }),
      })
    );
    expect(res.status).toBe(401);
  });

  it('POST /api/v1/notifications - rejects empty appIds array with 422', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title: 'Empty App IDs',
          body: 'Payload',
          appIds: [],
        }),
      })
    );
    expect(res.status).toBe(422);
  });

  let createdNotificationId = '';

  it('POST /api/v1/notifications - accepts and returns 202 with notificationId and queued status', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title: 'Flash Sale Alert',
          body: 'Enjoy 50% discount on all courses today!',
          imageUrl: 'https://images.flarepush.internal/sale.png',
          data: {
            campaign: 'black_friday',
            category: 'education',
          },
          appIds: [app1Id, app2Id],
        }),
      })
    );

    // CRITICAL: non-blocking 202 Accepted status
    expect(res.status).toBe(202);
    const json = await res.json();
    expect(json.notificationId).toBeDefined();
    expect(json.status).toBe('queued');

    createdNotificationId = json.notificationId;
  });

  it('GET /api/v1/notifications - lists notifications with total count', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications?limit=10', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.notifications)).toBe(true);
    expect(json.total).toBeGreaterThanOrEqual(1);

    const found = json.notifications.find((n: any) => n.id === createdNotificationId);
    expect(found).toBeDefined();
    expect(found.title).toBe('Flash Sale Alert');
    expect(found.targetAppIds).toContain(app1Id);
    expect(found.targetAppIds).toContain(app2Id);
  });

  it('GET /api/v1/notifications/:id - retrieves notification details and deliveries', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/notifications/${createdNotificationId}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.notification).toBeDefined();
    expect(json.notification.id).toBe(createdNotificationId);
    expect(json.notification.title).toBe('Flash Sale Alert');
    expect(json.notification.targetAppIds.length).toBe(2);
    expect(Array.isArray(json.notification.deliveries)).toBe(true);
  });

  it('GET /api/v1/notifications/:id - returns 404 for non-existent notification', async () => {
    const nonExistentId = '00000000-0000-0000-0000-000000000000';
    const res = await app.handle(
      new Request(`http://localhost/api/v1/notifications/${nonExistentId}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(404);
  });

  it('POST /api/v1/notifications - rejects non-HTTPS imageUrl with 422', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title: 'Plain http image',
          body: 'Should be rejected',
          imageUrl: 'http://example.com/banner.png',
          appIds: [app1Id],
        }),
      })
    );

    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/notifications - accepts https imageUrl with 202', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title: 'Rich push',
          body: 'Banner included',
          imageUrl: 'https://images.flarepush.internal/banner.png',
          appIds: [app1Id],
        }),
      })
    );

    expect(res.status).toBe(202);
    const json = await res.json();
    expect(json.notificationId).toBeDefined();
    expect(json.status).toBe('queued');
  });
});

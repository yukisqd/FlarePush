import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../index';
import { db, users, firebaseApps, notifications, notificationTargets, deliveries } from '../db';
import { eq } from 'drizzle-orm';

describe('Notification History & Detail Routes (Integration)', () => {
  const adminEmail = 'history-admin@flarepush.internal';
  const adminPassword = 'AdminPassword123!';
  let authToken = '';
  let testApp1Id = '';
  let testApp2Id = '';
  let partialNotifId = '';
  let completedNotifId = '';

  beforeAll(async () => {
    // 1. Ensure admin user exists and get token
    const existing = await db.select().from(users).where(eq(users.email, adminEmail));
    let userId = existing[0]?.id;
    if (!userId) {
      const hash = await Bun.password.hash(adminPassword);
      const [u] = await db
        .insert(users)
        .values({
          email: adminEmail,
          passwordHash: hash,
          role: 'admin',
        })
        .returning();
      userId = u.id;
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

    // 2. Ensure test apps exist
    const [app1] = await db
      .insert(firebaseApps)
      .values({
        name: 'History App 1',
        firebaseProjectId: `hist-proj-1-${Date.now()}`,
        credentialsEncrypted: 'mock:enc:data1',
        isActive: true,
      })
      .returning();
    testApp1Id = app1.id;

    const [app2] = await db
      .insert(firebaseApps)
      .values({
        name: 'History App 2',
        firebaseProjectId: `hist-proj-2-${Date.now()}`,
        credentialsEncrypted: 'mock:enc:data2',
        isActive: true,
      })
      .returning();
    testApp2Id = app2.id;

    // 3. Seed a completed notification
    const [notifComp] = await db
      .insert(notifications)
      .values({
        title: 'Full Success Campaign',
        body: 'Sent to all users',
        status: 'completed',
        createdBy: userId,
      })
      .returning();
    completedNotifId = notifComp.id;

    await db.insert(notificationTargets).values([
      { notificationId: completedNotifId, firebaseAppId: testApp1Id },
    ]);

    await db.insert(deliveries).values([
      {
        notificationId: completedNotifId,
        firebaseAppId: testApp1Id,
        successCount: 150,
        failureCount: 0,
        error: null,
      },
    ]);

    // 4. Seed a partial notification (1 app success, 1 app failure)
    const [notifPart] = await db
      .insert(notifications)
      .values({
        title: 'Partial Success Campaign',
        body: 'Mixed results notification',
        status: 'partial',
        createdBy: userId,
      })
      .returning();
    partialNotifId = notifPart.id;

    await db.insert(notificationTargets).values([
      { notificationId: partialNotifId, firebaseAppId: testApp1Id },
      { notificationId: partialNotifId, firebaseAppId: testApp2Id },
    ]);

    await db.insert(deliveries).values([
      {
        notificationId: partialNotifId,
        firebaseAppId: testApp1Id,
        successCount: 100,
        failureCount: 0,
        error: null,
      },
      {
        notificationId: partialNotifId,
        firebaseAppId: testApp2Id,
        successCount: 0,
        failureCount: 25,
        error: { message: 'Some devices failed to deliver' },
      },
    ]);
  });

  it('GET /api/v1/notifications - rejects unauthenticated requests with 401', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications', {
        method: 'GET',
      })
    );
    expect(res.status).toBe(401);
  });

  it('GET /api/v1/notifications - returns notifications list with targets and deliveries counts', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications?limit=20&offset=0', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.notifications)).toBe(true);
    expect(json.total).toBeGreaterThanOrEqual(2);

    // Verify partial notification in list
    const partial = json.notifications.find((n: any) => n.id === partialNotifId);
    expect(partial).toBeDefined();
    expect(partial.status).toBe('partial');
    expect(partial.totalSuccess).toBe(100);
    expect(partial.totalFailure).toBe(25);
    expect(partial.targetApps).toBeDefined();
    expect(partial.targetApps.length).toBe(2);

    // Verify completed notification in list
    const completed = json.notifications.find((n: any) => n.id === completedNotifId);
    expect(completed).toBeDefined();
    expect(completed.status).toBe('completed');
    expect(completed.totalSuccess).toBe(150);
    expect(completed.totalFailure).toBe(0);
  });

  it('GET /api/v1/notifications/:id - retrieves full detail with per-app delivery stats', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/notifications/${partialNotifId}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.notification).toBeDefined();
    expect(json.notification.id).toBe(partialNotifId);
    expect(json.notification.status).toBe('partial');
    expect(Array.isArray(json.notification.deliveries)).toBe(true);
    expect(json.notification.deliveries.length).toBe(2);

    // Check delivery breakdown
    const app1Deliv = json.notification.deliveries.find(
      (d: any) => d.appId === testApp1Id
    );
    expect(app1Deliv).toBeDefined();
    expect(app1Deliv.successCount).toBe(100);
    expect(app1Deliv.failureCount).toBe(0);
    expect(app1Deliv.appName).toBe('History App 1');

    const app2Deliv = json.notification.deliveries.find(
      (d: any) => d.appId === testApp2Id
    );
    expect(app2Deliv).toBeDefined();
    expect(app2Deliv.successCount).toBe(0);
    expect(app2Deliv.failureCount).toBe(25);
    expect(app2Deliv.error).toBeDefined();
  });

  it('GET /api/v1/notifications/:id - returns 404 for non-existent notification ID', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications/00000000-0000-0000-0000-000000000000', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      })
    );

    expect(res.status).toBe(404);
  });
});

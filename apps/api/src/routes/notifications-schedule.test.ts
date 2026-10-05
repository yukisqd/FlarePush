import { describe, expect, it, beforeAll, mock } from 'bun:test';
import { app } from '../index';
import { db, users, firebaseApps } from '../db';
import { eq } from 'drizzle-orm';
import { getPushQueue, buildPushJobId } from '../workers/queue';
import { NotificationService } from '../services/notification.service';
import { notificationRepository } from '../repositories/notification.repository';
import { appRepository } from '../repositories/app.repository';

describe('Scheduled Notifications (Integration)', () => {
  const adminEmail = 'schedule-admin@flarepush.internal';
  const adminPassword = 'AdminPassword123!';
  let authToken = '';
  let userId = '';
  let appId = '';

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${authToken}`,
  });

  beforeAll(async () => {
    const existing = await db.select().from(users).where(eq(users.email, adminEmail));
    if (existing.length === 0) {
      const hash = await Bun.password.hash(adminPassword);
      const [u] = await db
        .insert(users)
        .values({ email: adminEmail, passwordHash: hash, role: 'admin' })
        .returning();
      userId = u.id;
    } else {
      userId = existing[0].id;
    }

    const loginRes = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      })
    );
    authToken = (await loginRes.json()).token;

    const [created] = await db
      .insert(firebaseApps)
      .values({
        name: 'Schedule Test App',
        firebaseProjectId: `sched-proj-${Date.now()}`,
        credentialsEncrypted: 'mock:enc:sched',
        isActive: true,
      })
      .returning();
    appId = created.id;
  });

  it('POST without sendAt still returns 202 queued (immediate regression)', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: 'Immediate still works',
          body: 'No sendAt given',
          appIds: [appId],
        }),
      })
    );
    expect(res.status).toBe(202);
    const json = await res.json();
    expect(json.status).toBe('queued');
    expect(json.sendAt).toBeUndefined();
  });

  it('POST with past sendAt returns 422', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: 'Past send',
          body: 'Should be rejected',
          appIds: [appId],
          sendAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        }),
      })
    );
    expect(res.status).toBe(422);
  });

  let scheduledId = '';
  let scheduledSendAt = '';

  it('POST with future sendAt returns 202 scheduled with delayed job enqueued', async () => {
    scheduledSendAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const res = await app.handle(
      new Request('http://localhost/api/v1/notifications', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: 'Scheduled campaign',
          body: 'Goes out later',
          appIds: [appId],
          sendAt: scheduledSendAt,
        }),
      })
    );
    expect(res.status).toBe(202);
    const json = await res.json();
    expect(json.status).toBe('scheduled');
    expect(json.sendAt).toBeDefined();
    scheduledId = json.notificationId;

    // Delayed BullMQ job exists under the deterministic job id
    const delayed = await getPushQueue().getDelayed();
    const ids = delayed.map((j) => j.id ?? j.name);
    expect(delayed.map((j) => j.id)).toContain(buildPushJobId(scheduledId, appId));
    expect(ids.length).toBeGreaterThan(0);
  });

  it('GET detail shows scheduled status with sendAt', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/notifications/${scheduledId}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.notification.status).toBe('scheduled');
    expect(json.notification.sendAt).toBeDefined();
    expect(json.notification.cancelledAt).toBeNull();
  });

  it('GET list accepts status=scheduled filter', async () => {
    const res = await app.handle(
      new Request(
        `http://localhost/api/v1/notifications?limit=50&status=scheduled`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${authToken}` },
        }
      )
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.notifications.find((n: any) => n.id === scheduledId)).toBeDefined();
    for (const n of json.notifications) {
      expect(n.status).toBe('scheduled');
    }
  });

  it('POST cancel transitions scheduled to cancelled and removes delayed job', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/notifications/${scheduledId}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('cancelled');

    const delayed = await getPushQueue().getDelayed();
    expect(delayed.map((j) => j.id)).not.toContain(buildPushJobId(scheduledId, appId));

    const detail = await app.handle(
      new Request(`http://localhost/api/v1/notifications/${scheduledId}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    const detailJson = await detail.json();
    expect(detailJson.notification.status).toBe('cancelled');
    expect(detailJson.notification.cancelledAt).toBeDefined();
  });

  it('POST cancel twice returns 409 CONFLICT', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/notifications/${scheduledId}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.error.code).toBe('CONFLICT');
  });

  it('POST cancel on unknown id returns 404', async () => {
    const res = await app.handle(
      new Request(
        'http://localhost/api/v1/notifications/00000000-0000-0000-0000-000000000000/cancel',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        }
      )
    );
    expect(res.status).toBe(404);
  });

  it('dispatch with mocked queue enqueues delay > 0 and deterministic jobId', async () => {
    const add = mock(async () => ({ id: 'job-1' }));
    const fakeQueue = { add } as any;
    const service = new NotificationService(notificationRepository, appRepository, fakeQueue);

    const sendAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const result = await service.dispatchNotification(
      {
        title: 'Mock queue check',
        body: 'Assert delay and jobId',
        data: {},
        targets: [{ appId }],
        sendAt,
      },
      userId
    );

    expect(result.status).toBe('scheduled');
    expect(add).toHaveBeenCalledTimes(1);
    const [name, payload, opts] = add.mock.calls[0] as any[];
    expect(opts.delay).toBeGreaterThan(0);
    expect(opts.jobId).toBe(buildPushJobId(result.notificationId, appId, null));
    expect(opts.jobId).toMatch(/^push_[0-9a-f-]+_[0-9a-f-]+$/);
    expect(payload.topic).toBeNull();

    // Leave no stray scheduled rows behind for other suites to trip over
    await service.cancelScheduledNotification(result.notificationId);
  });
});

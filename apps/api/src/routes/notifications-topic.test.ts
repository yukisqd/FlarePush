import { describe, expect, it, beforeAll, mock } from 'bun:test';
import { eq } from 'drizzle-orm';
import { app } from '../index';
import { db, users, firebaseApps, devices, notifications, deliveries } from '../db';
import { notificationTargets } from '../../../../drizzle/schema';
import { getPushQueue, buildPushJobId } from '../workers/queue';
import { PushWorkerProcessor } from '../workers/push-worker';
import { deviceRepository } from '../repositories/device.repository';
import { notificationRepository } from '../repositories/notification.repository';

const B = 'http://localhost/api/v1';

describe('FCM topic targets (P3-C Integration)', () => {
  const adminEmail = 'topic-admin@flarepush.internal';
  const adminPassword = 'AdminPassword123!';
  let authToken = '';
  let appId = '';
  let appBId = '';
  let inactiveAppId = '';

  const H = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${authToken}`,
  });

  const post = (payload: Record<string, unknown>) =>
    app.handle(
      new Request(`${B}/notifications`, {
        method: 'POST',
        headers: H(),
        body: JSON.stringify(payload),
      })
    );

  /** Worker with fully mocked FCM; records which API each path used. */
  const makeWorker = (opts: { topicFails?: boolean; tokenFails?: boolean } = {}) => {
    const calls = { send: [] as any[], multicast: [] as any[], deviceLoads: [] as string[] };
    const processor = new PushWorkerProcessor(
      {
        findTokensByAppId: mock(async (id: string) => {
          calls.deviceLoads.push(id);
          return deviceRepository.findTokensByAppId(id);
        }),
        deleteByTokens: mock(async () => 0),
      } as any,
      notificationRepository,
      {
        getAppClient: mock(async () => ({ name: 'mock' })),
        deactivateForCredentialError: mock(async () => false),
      } as any,
      () => ({
        send: mock(async (message: any) => {
          calls.send.push(message);
          if (opts.topicFails) throw new Error('topics message rejected: invalid topic');
          return 'projects/mock/messages/1';
        }),
        sendEachForMulticast: mock(async (message: any) => {
          calls.multicast.push(message);
          return {
            successCount: message.tokens.length,
            failureCount: 0,
            responses: message.tokens.map(() => ({ success: true, messageId: 'm' })),
          };
        }),
      })
    );
    return { processor, calls };
  };

  const targetRowsOf = async (notificationId: string) =>
    db
      .select()
      .from(notificationTargets)
      .where(eq(notificationTargets.notificationId, notificationId));

  const removeJobs = async (notificationId: string, apps: string[]) => {
    for (const appId of apps) {
      for (const topic of [null, 'news.v2', 'promo']) {
        const job = await getPushQueue().getJob(buildPushJobId(notificationId, appId, topic));
        if (job) await job.remove().catch(() => {});
      }
    }
  };

  beforeAll(async () => {
    const existing = await db.select().from(users).where(eq(users.email, adminEmail));
    let userId = existing[0]?.id;
    if (!userId) {
      const hash = await Bun.password.hash(adminPassword);
      const [u] = await db
        .insert(users)
        .values({ email: adminEmail, passwordHash: hash, role: 'admin' })
        .returning();
      userId = u.id;
    }

    const loginRes = await app.handle(
      new Request(`${B}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      })
    );
    authToken = (await loginRes.json()).token;

    const stamp = Date.now();
    const [a] = await db
      .insert(firebaseApps)
      .values({
        name: 'Topic App A',
        firebaseProjectId: `topic-a-${stamp}`,
        credentialsEncrypted: 'mock:enc:topic',
        isActive: true,
      })
      .returning();
    const [b] = await db
      .insert(firebaseApps)
      .values({
        name: 'Topic App B',
        firebaseProjectId: `topic-b-${stamp}`,
        credentialsEncrypted: 'mock:enc:topic',
        isActive: true,
      })
      .returning();
    const [c] = await db
      .insert(firebaseApps)
      .values({
        name: 'Inactive App',
        firebaseProjectId: `topic-inactive-${stamp}`,
        credentialsEncrypted: 'mock:enc:topic',
        isActive: false,
      })
      .returning();

    appId = a.id;
    appBId = b.id;
    inactiveAppId = c.id;

    await db.insert(devices).values([
      { firebaseAppId: appId, token: `topic-tok-a-${stamp}`, platform: 'android' },
      { firebaseAppId: appId, token: `topic-tok-b-${stamp}`, platform: 'ios' },
      // appB is the all-devices half of the mixed-modes case, so it needs at
      // least one token or the token path short-circuits on "no tokens".
      { firebaseAppId: appBId, token: `topic-tok-c-${stamp}`, platform: 'web' },
    ]);
  });

  it('POST with a topic target returns 202 and persists the topic snapshot', async () => {
    const res = await post({
      title: 'Topic send',
      body: 'To news topic',
      targets: [{ appId, topic: 'news.v2' }],
    });
    expect(res.status).toBe(202);
    const json = await res.json();
    expect(json.status).toBe('queued');

    const rows = await targetRowsOf(json.notificationId);
    expect(rows.length).toBe(1);
    expect(rows[0].firebaseAppId).toBe(appId);
    expect(rows[0].topic).toBe('news.v2');

    const row = (await db.select().from(notifications).where(eq(notifications.id, json.notificationId)))[0];
    expect(row.status).toBe('queued');
    expect(row.sendAt).toBeNull();

    await removeJobs(json.notificationId, [appId]);
  });

  it('a topic job enqueues topic on the payload and skips device loading', async () => {
    const res = await post({
      title: 'Topic payload',
      body: 'Check job payload',
      targets: [{ appId, topic: 'promo' }],
    });
    const json = await res.json();

    const job = await getPushQueue().getJob(
      buildPushJobId(json.notificationId, appId, 'promo')
    );
    expect(job).toBeTruthy();
    const data = job!.data as any;
    expect(data.topic).toBe('promo');
    expect(data.appId).toBe(appId);
    expect(data.notificationId).toBe(json.notificationId);

    const { processor, calls } = makeWorker();
    const result = await processor.processPushJob(data);

    expect(result).toMatchObject({ successCount: 1, failureCount: 0, skipped: false });
    expect(calls.send.length).toBe(1);
    expect(calls.send[0].topic).toBe('promo');
    expect('tokens' in calls.send[0]).toBe(false);
    expect(calls.multicast.length).toBe(0);
    // The whole point: a topic job never touches the devices table.
    expect(calls.deviceLoads.length).toBe(0);

    const rows = await db
      .select()
      .from(deliveries)
      .where(eq(deliveries.notificationId, json.notificationId));
    expect(rows.length).toBe(1);
    expect(rows[0].successCount).toBe(1);
    expect(rows[0].failureCount).toBe(0);

    const after = (await db.select().from(notifications).where(eq(notifications.id, json.notificationId)))[0];
    expect(after.status).toBe('sent');

    await removeJobs(json.notificationId, [appId]);
  });

  it('ALL-DEVICES regression: topic omitted still uses the token multicast path', async () => {
    const res = await post({
      title: 'All devices regression',
      body: 'No topic here',
      targets: [{ appId }],
    });
    const json = await res.json();

    const rows = await targetRowsOf(json.notificationId);
    expect(rows[0].topic).toBeNull();

    const { processor, calls } = makeWorker();
    const result = await processor.processPushJob({
      notificationId: json.notificationId,
      appId,
      topic: null,
      title: 'All devices regression',
      body: 'No topic here',
    });

    expect(calls.send.length).toBe(0);
    expect(calls.multicast.length).toBe(1);
    expect(calls.multicast[0].tokens.length).toBeGreaterThan(0);
    expect('topic' in calls.multicast[0]).toBe(false);
    expect(calls.deviceLoads).toEqual([appId]);
    expect(result.successCount).toBeGreaterThan(0);

    const drows = await db
      .select()
      .from(deliveries)
      .where(eq(deliveries.notificationId, json.notificationId));
    expect(drows.length).toBe(1);

    await removeJobs(json.notificationId, [appId]);
  });

  it('deprecated appIds[] still delivers to all tokens', async () => {
    const res = await post({
      title: 'Legacy appIds',
      body: 'Shorthand path',
      appIds: [appId],
    });
    expect(res.status).toBe(202);
    const json = await res.json();

    const rows = await targetRowsOf(json.notificationId);
    expect(rows[0].topic).toBeNull();

    const { processor, calls } = makeWorker();
    await processor.processPushJob({
      notificationId: json.notificationId,
      appId,
      title: 'Legacy appIds',
      body: 'Shorthand path',
    });
    expect(calls.multicast.length).toBe(1);
    expect(calls.send.length).toBe(0);

    await removeJobs(json.notificationId, [appId]);
  });

  it('TWO apps, ONE topic + ONE all-devices: two jobs, two worker paths', async () => {
    const res = await post({
      title: 'Mixed modes',
      body: 'One topic, one broadcast',
      targets: [{ appId, topic: 'news.v2' }, { appId: appBId }],
    });
    expect(res.status).toBe(202);
    const json = await res.json();

    const rows = await targetRowsOf(json.notificationId);
    expect(rows.length).toBe(2);
    const topicRow = rows.find((r) => r.firebaseAppId === appId);
    const tokenRow = rows.find((r) => r.firebaseAppId === appBId);
    expect(topicRow?.topic).toBe('news.v2');
    expect(tokenRow?.topic).toBeNull();

    // Distinct deterministic job ids.
    const topicJob = await getPushQueue().getJob(buildPushJobId(json.notificationId, appId, 'news.v2'));
    const tokenJob = await getPushQueue().getJob(buildPushJobId(json.notificationId, appBId, null));
    expect(topicJob).toBeTruthy();
    expect(tokenJob).toBeTruthy();
    expect(topicJob!.id).not.toBe(tokenJob!.id);

    const { processor, calls } = makeWorker();
    await processor.processPushJob(topicJob!.data as any);
    await processor.processPushJob(tokenJob!.data as any);

    expect(calls.send.length).toBe(1);
    expect(calls.send[0].topic).toBe('news.v2');
    expect(calls.multicast.length).toBe(1);
    expect(calls.deviceLoads).toEqual([appBId]);

    const drows = await db
      .select()
      .from(deliveries)
      .where(eq(deliveries.notificationId, json.notificationId));
    expect(drows.length).toBe(2);

    await removeJobs(json.notificationId, [appId, appBId]);
  });

  it('scheduled + topic stays delayed, and cancel still no-ops the worker', async () => {
    const sendAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const res = await post({
      title: 'Scheduled topic',
      body: 'Later, to a topic',
      targets: [{ appId, topic: 'news.v2' }],
      sendAt,
    });
    expect(res.status).toBe(202);
    const json = await res.json();
    expect(json.status).toBe('scheduled');
    expect(json.sendAt).toBeDefined();

    const job = await getPushQueue().getJob(buildPushJobId(json.notificationId, appId, 'news.v2'));
    expect(job).toBeTruthy();
    expect(job!.opts.delay).toBeGreaterThan(0);
    expect((job!.data as any).topic).toBe('news.v2');

    const row = (await db.select().from(notifications).where(eq(notifications.id, json.notificationId)))[0];
    expect(row.status).toBe('scheduled');

    // Cancel removes the topic job and the worker NO-OPs afterwards.
    const cancelRes = await app.handle(
      new Request(`${B}/notifications/${json.notificationId}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    expect(cancelRes.status).toBe(200);
    expect((await cancelRes.json()).status).toBe('cancelled');

    const afterCancel = await getPushQueue().getJob(
      buildPushJobId(json.notificationId, appId, 'news.v2')
    );
    expect(afterCancel).toBeFalsy();

    const { processor, calls } = makeWorker();
    const result = await processor.processPushJob({
      notificationId: json.notificationId,
      appId,
      topic: 'news.v2',
      title: 'Scheduled topic',
      body: 'Later, to a topic',
    });
    expect(result.skipped).toBe(true);
    expect(calls.send.length).toBe(0);
    expect(calls.multicast.length).toBe(0);
    expect(calls.deviceLoads.length).toBe(0);

    const drows = await db
      .select()
      .from(deliveries)
      .where(eq(deliveries.notificationId, json.notificationId));
    expect(drows.length).toBe(0);
  });

  it('strips a pasted /topics/ prefix before persisting', async () => {
    const res = await post({
      title: 'Prefixed topic',
      body: 'Operator pasted the console form',
      targets: [{ appId, topic: '/topics/news.v2' }],
    });
    expect(res.status).toBe(202);
    const json = await res.json();

    const rows = await targetRowsOf(json.notificationId);
    expect(rows[0].topic).toBe('news.v2');

    await removeJobs(json.notificationId, [appId]);
  });

  it('rejects an invalid topic charset with 422', async () => {
    const res = await post({
      title: 'Bad topic',
      body: 'Should be rejected',
      targets: [{ appId, topic: 'bad topic!' }],
    });
    expect(res.status).toBe(422);
  });

  it('rejects mixing targets and appIds with 422', async () => {
    const res = await post({
      title: 'Mixed shape',
      body: 'Both shapes',
      targets: [{ appId, topic: 'news' }],
      appIds: [appBId],
    });
    expect(res.status).toBe(422);
  });

  it('rejects a duplicate appId in targets with 422', async () => {
    const res = await post({
      title: 'Dup app',
      body: 'Same app twice',
      targets: [{ appId }, { appId, topic: 'news' }],
    });
    expect(res.status).toBe(422);
  });

  it('rejects empty targets with 422', async () => {
    const res = await post({ title: 'No targets', body: 'Nobody', targets: [] });
    expect(res.status).toBe(422);
  });

  it('fails the send with 422 listing inactive app ids (never silently drops)', async () => {
    const res = await post({
      title: 'Inactive target',
      body: 'Should fail loudly',
      targets: [{ appId, topic: 'news' }, { appId: inactiveAppId }],
    });
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('INACTIVE_TARGET_APPS');
    expect(JSON.stringify(json.error)).toContain(inactiveAppId);

    // Nothing persisted for a failed validation.
    const { count } = (await db.execute(
      `SELECT count(*)::int AS count FROM notifications WHERE title = 'Inactive target'`
    ))[0] as any;
    expect(count).toBe(0);
  });

  it('GET detail exposes per-target topic, and history rows carry it too', async () => {
    const res = await post({
      title: 'Topic detail',
      body: 'Inspect me',
      targets: [{ appId, topic: 'news.v2' }, { appId: appBId }],
    });
    const json = await res.json();

    const detail = await app.handle(
      new Request(`${B}/notifications/${json.notificationId}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    expect(detail.status).toBe(200);
    const detailJson = await detail.json();
    expect(detailJson.notification.targets).toEqual([
      { appId, topic: 'news.v2' },
      { appId: appBId, topic: null },
    ]);

    const list = await app.handle(
      new Request(`${B}/notifications?limit=100`, {
        headers: { Authorization: `Bearer ${authToken}` },
      })
    );
    const listJson = await list.json();
    const row = listJson.notifications.find((n: any) => n.id === json.notificationId);
    expect(row).toBeDefined();
    const topicTarget = row.targets.find((t: any) => t.appId === appId);
    expect(topicTarget.topic).toBe('news.v2');

    await removeJobs(json.notificationId, [appId, appBId]);
  });

  it('topic send failure marks the target failed without touching devices', async () => {
    const res = await post({
      title: 'Topic fails',
      body: 'Bad topic at FCM',
      targets: [{ appId: appBId, topic: 'ghost.topic' }],
    });
    const json = await res.json();

    const job = await getPushQueue().getJob(
      buildPushJobId(json.notificationId, appBId, 'ghost.topic')
    );
    expect(job).toBeTruthy();

    const { processor, calls } = makeWorker({ topicFails: true });
    const result = await processor.processPushJob(job!.data as any);

    expect(result).toMatchObject({ successCount: 0, failureCount: 1 });
    expect(calls.deviceLoads.length).toBe(0);

    const drows = await db
      .select()
      .from(deliveries)
      .where(eq(deliveries.notificationId, json.notificationId));
    expect(drows[0].failureCount).toBe(1);
    expect(JSON.stringify(drows[0].error)).toContain('ghost.topic');

    const after = (await db.select().from(notifications).where(eq(notifications.id, json.notificationId)))[0];
    expect(after.status).toBe('failed');

    await removeJobs(json.notificationId, [appBId]);
  });
});

import { describe, it, expect, mock, beforeEach } from 'bun:test';
import { PushWorkerProcessor, type MessagingGetter } from './push-worker';

describe('PushWorkerProcessor (Unit)', () => {
  let mockDeviceRepo: any;
  let mockNotificationRepo: any;
  let mockFirebaseService: any;
  let mockMessaging: any;
  let processor: PushWorkerProcessor;

  beforeEach(() => {
    mockDeviceRepo = {
      findTokensByAppId: mock(async () => ['token1', 'token2']),
      deleteByTokens: mock(async () => 1),
    };

    mockNotificationRepo = {
      recordDelivery: mock(async () => ({ id: 'del-1' })),
      getDeliverySummary: mock(async () => ({
        targetCount: 1,
        deliveryCount: 1,
        totalSuccess: 1,
        totalFailure: 0,
      })),
      updateStatus: mock(async () => {}),
      getStatus: mock(async () => 'queued'),
    };

    mockFirebaseService = {
      getAppClient: mock(async () => ({ name: 'app_app1' })),
      deactivateForCredentialError: mock(async () => false),
    };

    mockMessaging = {
      sendEachForMulticast: mock(async () => ({
        successCount: 2,
        failureCount: 0,
        responses: [
          { success: true, messageId: 'msg-1' },
          { success: true, messageId: 'msg-2' },
        ],
      })),
      send: mock(async () => 'projects/mock/messages/9000'),
    };

    const messagingGetter: MessagingGetter = () => mockMessaging;

    processor = new PushWorkerProcessor(
      mockDeviceRepo,
      mockNotificationRepo,
      mockFirebaseService,
      messagingGetter
    );
  });

  it('chunks 1200 tokens into 3 batches of <= 500 and sends each for multicast', async () => {
    // Generate 1200 fake tokens
    const fakeTokens = Array.from({ length: 1200 }, (_, i) => `token_${i}`);
    mockDeviceRepo.findTokensByAppId = mock(async () => fakeTokens);

    mockMessaging.sendEachForMulticast = mock(async (payload: any) => ({
      successCount: payload.tokens.length,
      failureCount: 0,
      responses: payload.tokens.map((_: any, idx: number) => ({
        success: true,
        messageId: `msg-${idx}`,
      })),
    }));

    const result = await processor.processPushJob({
      notificationId: 'notif-1',
      appId: 'app-1',
      title: 'Broadcast',
      body: 'To 1200 devices',
    });

    expect(mockMessaging.sendEachForMulticast).toHaveBeenCalledTimes(3);
    expect(result.successCount).toBe(1200);
    expect(result.failureCount).toBe(0);
    expect(mockNotificationRepo.recordDelivery).toHaveBeenCalledTimes(1);
    expect(mockNotificationRepo.updateStatus).toHaveBeenCalledWith('notif-1', 'sent');
  });

  it('prunes stale tokens on invalid-registration-token error', async () => {
    mockDeviceRepo.findTokensByAppId = mock(async () => ['good-token', 'stale-token-1']);

    mockMessaging.sendEachForMulticast = mock(async () => ({
      successCount: 1,
      failureCount: 1,
      responses: [
        { success: true, messageId: 'msg-1' },
        {
          success: false,
          error: {
            code: 'messaging/registration-token-not-registered',
            message: 'Token is no longer valid',
          },
        },
      ],
    }));

    const result = await processor.processPushJob({
      notificationId: 'notif-2',
      appId: 'app-1',
      title: 'Pruning Test',
      body: 'Prune bad tokens',
    });

    expect(result.successCount).toBe(1);
    expect(result.failureCount).toBe(1);
    expect(mockDeviceRepo.deleteByTokens).toHaveBeenCalledWith('app-1', ['stale-token-1']);
  });

  it('passes imageUrl into the multicast payload image fields', async () => {
    const imageUrl = 'https://images.flarepush.internal/banner.png';
    let captured: any = null;
    mockMessaging.sendEachForMulticast = mock(async (payload: any) => {
      captured = payload;
      return {
        successCount: payload.tokens.length,
        failureCount: 0,
        responses: payload.tokens.map((_: any, idx: number) => ({
          success: true,
          messageId: `msg-${idx}`,
        })),
      };
    });

    await processor.processPushJob({
      notificationId: 'notif-img',
      appId: 'app-1',
      title: 'With image',
      body: 'Banner included',
      imageUrl,
    });

    expect(mockMessaging.sendEachForMulticast).toHaveBeenCalledTimes(1);
    expect(captured.notification?.imageUrl).toBe(imageUrl);
    expect(captured.android?.notification?.imageUrl).toBe(imageUrl);
    expect(captured.apns?.fcm_options?.image).toBe(imageUrl);
  });

  it('handles 0 tokens gracefully and writes delivery row with 0 sent', async () => {    mockDeviceRepo.findTokensByAppId = mock(async () => []);

    const result = await processor.processPushJob({
      notificationId: 'notif-empty',
      appId: 'app-empty',
      title: 'Empty app',
      body: 'No devices',
    });

    expect(result.successCount).toBe(0);
    expect(result.failureCount).toBe(0);
    expect(mockMessaging.sendEachForMulticast).not.toHaveBeenCalled();
    expect(mockNotificationRepo.recordDelivery).toHaveBeenCalledWith(
      expect.objectContaining({
        notificationId: 'notif-empty',
        firebaseAppId: 'app-empty',
        successCount: 0,
        failureCount: 0,
      })
    );
  });

  it('NO-OPs when the notification was cancelled before the delayed job fired', async () => {
    mockNotificationRepo.getStatus = mock(async () => 'cancelled');

    const result = await processor.processPushJob({
      notificationId: 'notif-cancelled',
      appId: 'app-1',
      title: 'Cancelled campaign',
      body: 'Should never send',
    });

    expect(result.skipped).toBe(true);
    expect(mockMessaging.sendEachForMulticast).not.toHaveBeenCalled();
    expect(mockNotificationRepo.recordDelivery).not.toHaveBeenCalled();
    expect(mockNotificationRepo.updateStatus).not.toHaveBeenCalled();
  });

  it('transitions scheduled to queued when a delayed job fires', async () => {
    mockNotificationRepo.getStatus = mock(async () => 'scheduled');

    await processor.processPushJob({
      notificationId: 'notif-scheduled',
      appId: 'app-1',
      title: 'Delayed campaign',
      body: 'Fires now',
    });

    expect(mockNotificationRepo.updateStatus).toHaveBeenCalledWith(
      'notif-scheduled',
      'queued'
    );
    expect(mockMessaging.sendEachForMulticast).toHaveBeenCalled();
  });
});

describe('PushWorkerProcessor — topic vs token targets (P3-C)', () => {
  let mockDeviceRepo: any;
  let mockNotificationRepo: any;
  let mockFirebaseService: any;
  let mockMessaging: any;
  let processor: PushWorkerProcessor;

  beforeEach(() => {
    mockDeviceRepo = {
      findTokensByAppId: mock(async () => ['token1', 'token2']),
      deleteByTokens: mock(async () => 0),
    };
    mockNotificationRepo = {
      recordDelivery: mock(async () => ({ id: 'del-1' })),
      getDeliverySummary: mock(async () => ({
        targetCount: 1,
        deliveryCount: 1,
        totalSuccess: 1,
        totalFailure: 0,
      })),
      updateStatus: mock(async () => {}),
      getStatus: mock(async () => 'queued'),
    };
    mockFirebaseService = {
      getAppClient: mock(async () => ({ name: 'app_app1' })),
      deactivateForCredentialError: mock(async () => false),
    };
    mockMessaging = {
      sendEachForMulticast: mock(async () => ({
        successCount: 1,
        failureCount: 0,
        responses: [{ success: true, messageId: 'm1' }],
      })),
      send: mock(async () => 'projects/mock/messages/1'),
    };
    processor = new PushWorkerProcessor(
      mockDeviceRepo,
      mockNotificationRepo,
      mockFirebaseService,
      () => mockMessaging
    );
  });

  it('topic job NEVER loads device tokens', async () => {
    await processor.processPushJob({
      notificationId: 'n-topic',
      appId: 'app-1',
      topic: 'news.v2',
      title: 'T',
      body: 'B',
    });

    expect(mockDeviceRepo.findTokensByAppId).not.toHaveBeenCalled();
    expect(mockDeviceRepo.deleteByTokens).not.toHaveBeenCalled();
  });

  it('topic job sends via send() and records 1 success / 0 failures', async () => {
    const result = await processor.processPushJob({
      notificationId: 'n-topic',
      appId: 'app-1',
      topic: 'news.v2',
      title: 'T',
      body: 'B',
    });

    expect(result).toMatchObject({ successCount: 1, failureCount: 0, skipped: false });
    expect(mockMessaging.send).toHaveBeenCalledTimes(1);

    const message = mockMessaging.send.mock.calls[0][0] as any;
    expect(message.topic).toBe('news.v2');
    // Never both: a topic message must carry no token/tokens.
    expect('tokens' in message).toBe(false);
    expect('token' in message).toBe(false);

    expect(mockNotificationRepo.recordDelivery).toHaveBeenCalledWith(
      expect.objectContaining({
        firebaseAppId: 'app-1',
        successCount: 1,
        failureCount: 0,
      })
    );
  });

  it('topic job NEVER calls sendEachForMulticast', async () => {
    await processor.processPushJob({
      notificationId: 'n-topic',
      appId: 'app-1',
      topic: 'news',
      title: 'T',
      body: 'B',
    });

    expect(mockMessaging.sendEachForMulticast).not.toHaveBeenCalled();
  });

  it('token job (topic null) NEVER calls send() with a topic message', async () => {
    const result = await processor.processPushJob({
      notificationId: 'n-tokens',
      appId: 'app-1',
      topic: null,
      title: 'T',
      body: 'B',
    });

    expect(mockDeviceRepo.findTokensByAppId).toHaveBeenCalledWith('app-1');
    expect(mockMessaging.sendEachForMulticast).toHaveBeenCalledTimes(1);
    expect(mockMessaging.send).not.toHaveBeenCalled();

    const message = mockMessaging.sendEachForMulticast.mock.calls[0][0] as any;
    expect(message.tokens).toEqual(['token1', 'token2']);
    expect('topic' in message).toBe(false);
    expect(result.successCount).toBe(1);
  });

  it('token job with topic omitted behaves exactly like topic: null', async () => {
    await processor.processPushJob({
      notificationId: 'n-omitted',
      appId: 'app-1',
      title: 'T',
      body: 'B',
    });

    expect(mockDeviceRepo.findTokensByAppId).toHaveBeenCalled();
    expect(mockMessaging.sendEachForMulticast).toHaveBeenCalledTimes(1);
    expect(mockMessaging.send).not.toHaveBeenCalled();
  });

  it('topic job treats an empty-string topic as all tokens', async () => {
    await processor.processPushJob({
      notificationId: 'n-empty-topic',
      appId: 'app-1',
      topic: '',
      title: 'T',
      body: 'B',
    });

    expect(mockDeviceRepo.findTokensByAppId).toHaveBeenCalled();
    expect(mockMessaging.send).not.toHaveBeenCalled();
  });

  it('topic failure records 0/1 with a sanitized error and no token load', async () => {
    mockMessaging.send = mock(async () => {
      const err = new Error('Topics message could not be sent: invalid topic');
      (err as any).code = 'messaging/invalid-argument';
      throw err;
    });

    const result = await processor.processPushJob({
      notificationId: 'n-topic-fail',
      appId: 'app-1',
      topic: 'news',
      title: 'T',
      body: 'B',
    });

    expect(result).toMatchObject({ successCount: 0, failureCount: 1, skipped: false });
    expect(mockDeviceRepo.findTokensByAppId).not.toHaveBeenCalled();
    expect(mockNotificationRepo.recordDelivery).toHaveBeenCalledWith(
      expect.objectContaining({
        successCount: 0,
        failureCount: 1,
        error: expect.objectContaining({ kind: 'topic', topic: 'news' }),
      })
    );
  });

  it('topic failure does NOT deactivate the app for a non-credential error', async () => {
    mockMessaging.send = mock(async () => {
      throw new Error('Topics message could not be sent: invalid topic');
    });

    await processor.processPushJob({
      notificationId: 'n-topic-fail2',
      appId: 'app-1',
      topic: 'news',
      title: 'T',
      body: 'B',
    });

    expect(mockFirebaseService.deactivateForCredentialError).not.toHaveBeenCalled();
  });

  it('topic failure DOES deactivate the app for a credential error', async () => {
    const credErr = new Error('auth/invalid-credential: bad certificate');
    mockMessaging.send = mock(async () => {
      throw credErr;
    });

    await processor.processPushJob({
      notificationId: 'n-topic-cred',
      appId: 'app-1',
      topic: 'news',
      title: 'T',
      body: 'B',
    });

    expect(mockFirebaseService.deactivateForCredentialError).toHaveBeenCalledWith(
      'app-1',
      credErr
    );
  });

  it('never writes a credential or PEM block into the stored error', async () => {
    mockMessaging.send = mock(async () => {
      throw new Error(
        'auth/invalid-credential -----BEGIN PRIVATE KEY-----AAAAsecret-----END PRIVATE KEY-----'
      );
    });

    await processor.processPushJob({
      notificationId: 'n-topic-pem',
      appId: 'app-1',
      topic: 'news',
      title: 'T',
      body: 'B',
    });

    const call = mockNotificationRepo.recordDelivery.mock.calls[0][0] as any;
    const serialized = JSON.stringify(call.error);
    expect(serialized).not.toContain('BEGIN PRIVATE KEY');
    expect(serialized).not.toContain('AAAAsecret');
    expect(serialized).toContain('REDACTED_PRIVATE_KEY');
  });

  it('topic job still respects a cancelled notification (no FCM call at all)', async () => {
    mockNotificationRepo.getStatus = mock(async () => 'cancelled');

    const result = await processor.processPushJob({
      notificationId: 'n-cancelled-topic',
      appId: 'app-1',
      topic: 'news',
      title: 'T',
      body: 'B',
    });

    expect(result.skipped).toBe(true);
    expect(mockMessaging.send).not.toHaveBeenCalled();
    expect(mockMessaging.sendEachForMulticast).not.toHaveBeenCalled();
    expect(mockNotificationRepo.recordDelivery).not.toHaveBeenCalled();
  });

  it('topic job transitions scheduled -> queued before sending', async () => {
    mockNotificationRepo.getStatus = mock(async () => 'scheduled');

    await processor.processPushJob({
      notificationId: 'n-sched-topic',
      appId: 'app-1',
      topic: 'news',
      title: 'T',
      body: 'B',
    });

    expect(mockNotificationRepo.updateStatus).toHaveBeenCalledWith('n-sched-topic', 'queued');
    expect(mockMessaging.send).toHaveBeenCalledTimes(1);
  });
});

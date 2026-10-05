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
    expect(mockNotificationRepo.updateStatus).toHaveBeenCalledWith('notif-1', 'completed');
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

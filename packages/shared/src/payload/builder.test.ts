import { describe, it, expect } from 'bun:test';
import { buildFcmMulticastPayload, sanitizeFcmData } from './builder';

describe('FCM Payload Builder', () => {
  it('builds standard message payload with title and body without image', () => {
    const payload = buildFcmMulticastPayload({
      tokens: ['token1', 'token2'],
      title: 'Hello FlarePush',
      body: 'Welcome to multi-app push notifications!',
    });

    expect(payload.tokens).toEqual(['token1', 'token2']);
    expect(payload.notification).toEqual({
      title: 'Hello FlarePush',
      body: 'Welcome to multi-app push notifications!',
    });
    expect(payload.android).toBeUndefined();
    expect(payload.apns).toBeUndefined();
  });

  it('builds payload with image and includes android.notification.imageUrl and apns image', () => {
    const imageUrl = 'https://images.flarepush.internal/banner.png';
    const payload = buildFcmMulticastPayload({
      tokens: ['token1'],
      title: 'Special Offer',
      body: 'Check out our new feature!',
      imageUrl,
    });

    expect(payload.notification?.imageUrl).toBe(imageUrl);
    expect(payload.android?.notification?.imageUrl).toBe(imageUrl);
    expect((payload.apns as any)?.fcm_options?.image).toBe(imageUrl);
    expect(payload.apns?.fcmOptions?.imageUrl).toBe(imageUrl);
  });

  it('sanitizes data payload to string key-value pairs', () => {
    const rawData = {
      actionUrl: '/dashboard/campaigns',
      count: 42,
      isActive: true,
    };

    const sanitized = sanitizeFcmData(rawData);
    expect(sanitized).toEqual({
      actionUrl: '/dashboard/campaigns',
      count: '42',
      isActive: 'true',
    });
  });

  it('includes sanitized data in multicast payload', () => {
    const payload = buildFcmMulticastPayload({
      tokens: ['token1'],
      title: 'Test',
      body: 'Test Body',
      data: {
        campaignId: 'camp-123',
        isPromotional: 'true',
      },
    });

    expect(payload.data).toEqual({
      campaignId: 'camp-123',
      isPromotional: 'true',
    });
  });

  it('throws error if data payload exceeds 4096 bytes', () => {
    const oversizedData = {
      huge: 'x'.repeat(4500),
    };

    expect(() => sanitizeFcmData(oversizedData)).toThrow(/exceeds 4KB/);
  });
});

import { describe, it, expect } from 'bun:test';
import { buildFcmMulticastPayload, buildTopicMessage, sanitizeFcmData } from './builder';
import { FCM_TOPIC_MAX_LENGTH } from '../constants';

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

describe('buildTopicMessage (P3-C)', () => {
  it('builds a topic message with topic and NO token/tokens field', () => {
    const payload = buildTopicMessage({
      topic: 'news.v2',
      title: 'Breaking',
      body: 'Something happened',
    });

    expect(payload.topic).toBe('news.v2');
    expect(payload.notification).toEqual({ title: 'Breaking', body: 'Something happened' });
    // FCM v1 rejects a message carrying both topic and tokens.
    expect('tokens' in payload).toBe(false);
    expect('token' in payload).toBe(false);
  });

  it('carries the image in the same platform blocks as the token path', () => {
    const imageUrl = 'https://images.flarepush.internal/banner.png';
    const topicPayload = buildTopicMessage({
      topic: 'news',
      title: 'With image',
      body: 'Body',
      imageUrl,
    });
    const tokenPayload = buildFcmMulticastPayload({
      tokens: ['t1'],
      title: 'With image',
      body: 'Body',
      imageUrl,
    });

    expect(topicPayload.notification?.imageUrl).toBe(imageUrl);
    expect(topicPayload.android?.notification?.imageUrl).toBe(imageUrl);
    expect(topicPayload.apns?.fcmOptions?.imageUrl).toBe(imageUrl);
    expect(topicPayload.apns?.fcm_options?.image).toBe(imageUrl);
    expect(topicPayload.webpush?.notification?.image).toBe(imageUrl);

    // Identical image handling on both paths, only the address differs.
    const { topic: _t, ...topicRest } = topicPayload;
    const { tokens: _k, ...tokenRest } = tokenPayload;
    expect(topicRest).toEqual(tokenRest);
  });

  it('sanitizes the data payload to string key-value pairs', () => {
    const payload = buildTopicMessage({
      topic: 'news',
      title: 'T',
      body: 'B',
      data: { count: 42, flag: true } as unknown as Record<string, string>,
    });

    expect(payload.data).toEqual({ count: '42', flag: 'true' });
  });

  it('omits data entirely when empty', () => {
    const payload = buildTopicMessage({ topic: 'news', title: 'T', body: 'B', data: {} });
    expect(payload.data).toBeUndefined();
  });

  it('throws on an invalid topic charset', () => {
    expect(() => buildTopicMessage({ topic: 'bad topic', title: 'T', body: 'B' })).toThrow(
      /Invalid FCM topic/
    );
  });

  it('throws on a topic longer than the limit', () => {
    expect(() =>
      buildTopicMessage({ topic: 'a'.repeat(FCM_TOPIC_MAX_LENGTH + 1), title: 'T', body: 'B' })
    ).toThrow(/Invalid FCM topic/);
  });

  it('throws on an empty topic', () => {
    expect(() => buildTopicMessage({ topic: '   ', title: 'T', body: 'B' })).toThrow(
      /Invalid FCM topic/
    );
  });

  it('does not accept a /topics/ prefixed name (must be stripped upstream)', () => {
    expect(() => buildTopicMessage({ topic: '/topics/news', title: 'T', body: 'B' })).toThrow(
      /Invalid FCM topic/
    );
  });
});

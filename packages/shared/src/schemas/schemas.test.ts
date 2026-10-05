import { describe, expect, it } from 'bun:test';
import {
  LoginRequestSchema,
  CreateAppRequestSchema,
  RegisterDeviceRequestSchema,
  CreateNotificationRequestSchema,
  NotificationStatusSchema,
  FCM_MULTICAST_LIMIT,
  NOTIFICATION_STATUSES,
  DEVICE_PLATFORMS,
} from '../index';

describe('Shared Schemas & Constants', () => {
  it('has expected constant values', () => {
    expect(FCM_MULTICAST_LIMIT).toBe(500);
    expect(NOTIFICATION_STATUSES).toEqual(['queued', 'scheduled', 'sent', 'partial', 'failed', 'cancelled']);
    expect(DEVICE_PLATFORMS).toEqual(['android', 'ios', 'web']);
  });

  describe('NotificationStatusSchema', () => {
    it('accepts every status in the vocabulary', () => {
      for (const status of NOTIFICATION_STATUSES) {
        expect(NotificationStatusSchema.safeParse(status).success).toBe(true);
      }
    });

    it('accepts sent as the single all-success terminal state', () => {
      expect(NotificationStatusSchema.safeParse('sent').success).toBe(true);
    });

    // Guards the P3 status cleanup: 'completed' was retired, not aliased.
    it('rejects the retired completed status', () => {
      expect(NotificationStatusSchema.safeParse('completed').success).toBe(false);
    });

    it('rejects statuses outside the vocabulary', () => {
      for (const status of ['', 'Completed', 'SENT ', 'pending', 'done']) {
        expect(NotificationStatusSchema.safeParse(status).success).toBe(false);
      }
    });
  });

  describe('LoginRequestSchema', () => {
    it('validates valid credentials', () => {
      const parsed = LoginRequestSchema.safeParse({
        email: 'admin@flarepush.internal',
        password: 'Password123!',
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects invalid email and short password', () => {
      const parsed = LoginRequestSchema.safeParse({
        email: 'not-an-email',
        password: '123',
      });
      expect(parsed.success).toBe(false);
    });
  });

  describe('CreateAppRequestSchema', () => {
    it('validates correct service account JSON string', () => {
      const sa = JSON.stringify({
        project_id: 'test-project',
        private_key: '-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgk...\n-----END PRIVATE KEY-----\n',
        client_email: 'firebase-adminsdk@test-project.iam.gserviceaccount.com',
      });

      const parsed = CreateAppRequestSchema.safeParse({
        name: 'Test App',
        firebaseProjectId: 'test-project',
        serviceAccountJson: sa,
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects invalid JSON or missing service account fields', () => {
      const parsed = CreateAppRequestSchema.safeParse({
        name: 'Test App',
        firebaseProjectId: 'test-project',
        serviceAccountJson: JSON.stringify({ client_email: 'not-enough' }),
      });
      expect(parsed.success).toBe(false);
    });
  });

  describe('RegisterDeviceRequestSchema', () => {
    it('validates device registration input', () => {
      const parsed = RegisterDeviceRequestSchema.safeParse({
        appId: '123e4567-e89b-12d3-a456-426614174000',
        token: 'fcm-sample-token-1234567890',
        platform: 'android',
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects invalid platform', () => {
      const parsed = RegisterDeviceRequestSchema.safeParse({
        appId: '123e4567-e89b-12d3-a456-426614174000',
        token: 'fcm-sample-token-1234567890',
        platform: 'windows',
      });
      expect(parsed.success).toBe(false);
    });
  });

  describe('CreateNotificationRequestSchema', () => {
    it('validates notification creation payload', () => {
      const parsed = CreateNotificationRequestSchema.safeParse({
        title: 'Breaking News',
        body: 'Here is the notification content',
        data: { key: 'value' },
        appIds: ['123e4567-e89b-12d3-a456-426614174000'],
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects empty appIds array', () => {
      const parsed = CreateNotificationRequestSchema.safeParse({
        title: 'Breaking News',
        body: 'Here is the notification content',
        appIds: [],
      });
      expect(parsed.success).toBe(false);
    });

    it('accepts public HTTPS image URLs', () => {
      const parsed = CreateNotificationRequestSchema.safeParse({
        title: 'Rich push',
        body: 'Banner included',
        imageUrl: 'https://images.flarepush.internal/banner.png',
        appIds: ['123e4567-e89b-12d3-a456-426614174000'],
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects http:// image URLs', () => {
      const parsed = CreateNotificationRequestSchema.safeParse({
        title: 'Rich push',
        body: 'Banner included',
        imageUrl: 'http://example.com/banner.png',
        appIds: ['123e4567-e89b-12d3-a456-426614174000'],
      });
      expect(parsed.success).toBe(false);
    });

    it('rejects localhost http:// image URLs (FCM cannot fetch them)', () => {
      const parsed = CreateNotificationRequestSchema.safeParse({
        title: 'Rich push',
        body: 'Banner included',
        imageUrl: 'http://localhost:9000/flarepush/notifications/x.png',
        appIds: ['123e4567-e89b-12d3-a456-426614174000'],
      });
      expect(parsed.success).toBe(false);
    });

    it('rejects data: image URLs', () => {
      const parsed = CreateNotificationRequestSchema.safeParse({
        title: 'Rich push',
        body: 'Banner included',
        imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
        appIds: ['123e4567-e89b-12d3-a456-426614174000'],
      });
      expect(parsed.success).toBe(false);
    });

    it('allows missing imageUrl (optional)', () => {
      const parsed = CreateNotificationRequestSchema.safeParse({
        title: 'Plain push',
        body: 'No image',
        appIds: ['123e4567-e89b-12d3-a456-426614174000'],
      });
      expect(parsed.success).toBe(true);
    });

    it('accepts a future sendAt for scheduled sends', () => {
      const parsed = CreateNotificationRequestSchema.safeParse({
        title: 'Scheduled push',
        body: 'Goes out later',
        appIds: ['123e4567-e89b-12d3-a456-426614174000'],
        sendAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects a past sendAt', () => {
      const parsed = CreateNotificationRequestSchema.safeParse({
        title: 'Scheduled push',
        body: 'In the past',
        appIds: ['123e4567-e89b-12d3-a456-426614174000'],
        sendAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      });
      expect(parsed.success).toBe(false);
    });

    it('accepts an omitted sendAt (immediate send)', () => {
      const parsed = CreateNotificationRequestSchema.safeParse({
        title: 'Immediate push',
        body: 'Goes out now',
        appIds: ['123e4567-e89b-12d3-a456-426614174000'],
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.sendAt).toBeUndefined();
      }
    });

    it('still rejects empty appIds when sendAt is present', () => {
      const parsed = CreateNotificationRequestSchema.safeParse({
        title: 'Scheduled push',
        body: 'No targets',
        appIds: [],
        sendAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      });
      expect(parsed.success).toBe(false);
    });
  });
});

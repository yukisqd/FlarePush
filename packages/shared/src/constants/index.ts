export const FCM_MULTICAST_LIMIT = 500;

export const NOTIFICATION_STATUSES = ['queued', 'completed', 'partial', 'failed'] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const DEVICE_PLATFORMS = ['android', 'ios', 'web'] as const;
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];

export const USER_ROLES = ['admin', 'super-admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

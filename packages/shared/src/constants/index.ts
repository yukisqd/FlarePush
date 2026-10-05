export const FCM_MULTICAST_LIMIT = 500;

// The single source of truth for the notification status vocabulary.
// Lifecycle: queued -> (scheduled ->) sent | partial | failed, or cancelled.
// 'completed' was the legacy all-success terminal state; it is gone, and
// migration 0003 backfills historical rows to 'sent'. No aliases.
export const NOTIFICATION_STATUSES = [
  'queued',
  'scheduled',
  'sent',
  'partial',
  'failed',
  'cancelled',
] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const DEVICE_PLATFORMS = ['android', 'ios', 'web'] as const;
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];

export const USER_ROLES = ['admin', 'super-admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const IMAGE_MAX_BYTES = 1_048_576; // 1MB per AGENTS.md §7

export const IMAGE_MIME = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type ImageMime = (typeof IMAGE_MIME)[number];

export const NOTIFICATION_DATA_MAX_BYTES = 4096; // FCM data payload cap (AGENTS.md §9)

export const IMAGE_EXT_BY_MIME: Record<ImageMime, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

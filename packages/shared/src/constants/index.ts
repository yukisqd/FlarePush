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

// ---------------------------------------------------------------------------
// Delivery target kinds (P3-C)
//
// A notification target is EXACTLY ONE of:
//   1. tokens — every stored device token of that Firebase app, sent in
//      multicast chunks of <= FCM_MULTICAST_LIMIT via sendEachForMulticast.
//   2. topic   — one FCM topic on that app, sent via send() on a message that
//      carries `topic` and NO token/tokens field.
//
// Never both on the same target row. Topic names are scoped to a single
// Firebase project, so the same topic string on two different apps means two
// independent sends against two topic namespaces.
// ---------------------------------------------------------------------------

/** Operators may paste this from the Firebase console; it is stripped. */
export const FCM_TOPIC_PREFIX = '/topics/';

/** Conservative upper bound: FCM allows longer, but stay predictable. */
export const FCM_TOPIC_MAX_LENGTH = 64;
export const FCM_TOPIC_MIN_LENGTH = 1;

/** Letters, numbers, '-', '_', '.', '~', '%'. Everything else is rejected. */
export const FCM_TOPIC_PATTERN = /^[A-Za-z0-9-_.~%]+$/;

// ---------------------------------------------------------------------------
// Composer presets
//
// The composer offers these as dropdowns so the common cases need no typing.
// They are a convenience ONLY: they are not a closed vocabulary, and they are
// never validated as a list. "Other" reveals a free-text field, so any valid
// topic or data key the operator needs still works.
//
// Kept here, next to FCM_TOPIC_PATTERN, because the "Other" sentinel is defined
// relative to that pattern (see PRESET_CUSTOM) and the two must not drift.
// ---------------------------------------------------------------------------

/**
 * Sentinel for "the preset list does not contain what I need".
 *
 * Deliberately contains '*', which FCM_TOPIC_PATTERN rejects. If this value
 * could ever leak into a request it would be refused by TopicSchema at the API
 * instead of silently creating a topic literally named "*custom*". A sentinel
 * built from legal topic characters (`__other__`) could not fail that way.
 */
export const PRESET_CUSTOM = '*custom*';

/** Frequently used FCM topics offered in the composer's topic dropdown. */
export const PRESET_TOPICS = ['ios', 'android', 'news'] as const;

/** Frequently used data payload keys offered in the composer's key dropdown. */
export const PRESET_DATA_KEYS = ['link'] as const;

export const IMAGE_EXT_BY_MIME: Record<ImageMime, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

// ---------------------------------------------------------------------------
// Image expiry presets (005)
//
// The composer's "Delete image after…" dropdown and the upload API's
// `expiresInHours` field read this one list, so the UI can never offer a value
// the API rejects. Membership is enforced, not a suggestion: an hour count
// outside this list is a 422.
//
// IMAGE_CLEANUP_DEFAULT_HOURS is a UI DEFAULT ONLY. Nothing is deleted until an
// operator arms a deadline on a specific image, so the panel never destroys
// anything on its own.
// ---------------------------------------------------------------------------

export const IMAGE_CLEANUP_PRESET_HOURS = [1, 6, 24, 72, 168] as const;
export type ImageCleanupPresetHour = (typeof IMAGE_CLEANUP_PRESET_HOURS)[number];

export const IMAGE_CLEANUP_DEFAULT_HOURS: ImageCleanupPresetHour = 24;

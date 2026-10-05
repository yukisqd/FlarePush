// Shared-schema deltas for 003-phase-2-rich-devices (append/merge into packages/shared).
// Single source of truth; backend routes + composer import these. No inline duplicates.

import { z } from 'zod';

// --- Image constants (new) ---
export const IMAGE_ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const IMAGE_MAX_BYTES = 1_048_576; // 1MB per AGENTS.md §7
export const IMAGE_EXT_BY_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

// --- imageUrl: public HTTPS, http only for localhost dev (refines CreateNotificationRequestSchema) ---
export const ImageUrlSchema = z
  .string()
  .url('Must be a valid URL')
  .refine(
    (url) => {
      try {
        const u = new URL(url);
        if (u.protocol === 'https:') return true;
        if (u.protocol === 'http:') {
          return u.hostname === 'localhost' || u.hostname === '127.0.0.1';
        }
        return false;
      } catch {
        return false;
      }
    },
    { message: 'Image URL must be public HTTPS (http allowed only for localhost dev)' }
  )
  .optional()
  .nullable()
  .or(z.literal(''));

// --- Upload response (new) ---
export const UploadImageResponseSchema = z.object({
  imageUrl: z.string().url(),
  key: z.string().min(1),
  contentType: z.enum(IMAGE_ALLOWED_MIME),
  size: z.number().int().positive().max(IMAGE_MAX_BYTES),
});
export type UploadImageResponse = z.infer<typeof UploadImageResponseSchema>;

// --- Device list query + counted response (extends existing DeviceResponseSchema) ---
export const ListDevicesQuerySchema = z.object({
  appId: z.string().uuid(),
  platform: z.enum(['android', 'ios', 'web']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
export const DeviceCountsSchema = z.object({
  total: z.number().int().min(0),
  android: z.number().int().min(0),
  ios: z.number().int().min(0),
  web: z.number().int().min(0),
});

// --- History query (new) ---
export const ListNotificationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  status: z.enum(['queued', 'completed', 'partial', 'failed']).optional(),
  appId: z.string().uuid().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

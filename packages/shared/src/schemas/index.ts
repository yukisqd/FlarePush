import { z } from 'zod';
import {
  NOTIFICATION_STATUSES,
  DEVICE_PLATFORMS,
  USER_ROLES,
  NOTIFICATION_DATA_MAX_BYTES,
  FCM_TOPIC_PREFIX,
  FCM_TOPIC_MIN_LENGTH,
  FCM_TOPIC_MAX_LENGTH,
  FCM_TOPIC_PATTERN,
  IMAGE_CLEANUP_PRESET_HOURS,
} from '../constants';

export const UserRoleSchema = z.enum(USER_ROLES);

export const LoginRequestSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const UserResponseSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: UserRoleSchema,
  createdAt: z.string().datetime(),
});
export type UserResponse = z.infer<typeof UserResponseSchema>;

export const ServiceAccountJsonSchema = z.object({
  project_id: z.string().min(1, 'project_id is required'),
  private_key: z.string().min(1, 'private_key is required'),
  client_email: z.string().email('client_email must be a valid email address'),
}).passthrough();
export type ServiceAccountJson = z.infer<typeof ServiceAccountJsonSchema>;

export const CreateAppRequestSchema = z
  .object({
    name: z.string().min(1, 'Name is required').max(255),
    firebaseProjectId: z.string().min(1, 'Firebase Project ID is required').max(255).optional(),
    serviceAccountJson: z.string().min(1, 'Service account JSON is required'),
  })
  .superRefine((data, ctx) => {
    try {
      const parsed = JSON.parse(data.serviceAccountJson);
      const res = ServiceAccountJsonSchema.safeParse(parsed);
      if (!res.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Invalid Google Service Account JSON: must include project_id, private_key, and client_email',
          path: ['serviceAccountJson'],
        });
      }
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid JSON string provided for serviceAccountJson',
        path: ['serviceAccountJson'],
      });
    }
  })
  .transform((data) => {
    let projectId = data.firebaseProjectId;
    if (!projectId) {
      try {
        const parsed = JSON.parse(data.serviceAccountJson);
        projectId = parsed.project_id;
      } catch {
        // Handled in superRefine
      }
    }
    return {
      ...data,
      firebaseProjectId: projectId as string,
    };
  });
export type CreateAppRequest = z.infer<typeof CreateAppRequestSchema>;
export type CreateAppInput = z.input<typeof CreateAppRequestSchema>;

export const UpdateAppRequestSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  isActive: z.boolean().optional(),
});
export type UpdateAppRequest = z.infer<typeof UpdateAppRequestSchema>;

export const AppResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  firebaseProjectId: z.string(),
  isActive: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type AppResponse = z.infer<typeof AppResponseSchema>;

export const DevicePlatformSchema = z.enum(DEVICE_PLATFORMS);

export const RegisterDeviceRequestSchema = z.object({
  appId: z.string().uuid('Invalid appId'),
  token: z.string().min(10, 'Device token too short'),
  platform: DevicePlatformSchema,
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
});
export type RegisterDeviceRequest = z.infer<typeof RegisterDeviceRequestSchema>;
export type RegisterDeviceInput = z.input<typeof RegisterDeviceRequestSchema>;

export const DeviceResponseSchema = z.object({
  id: z.string().uuid(),
  appId: z.string().uuid(),
  maskedToken: z.string(),
  platform: DevicePlatformSchema,
  lastSeen: z.string().datetime(),
  createdAt: z.string().datetime(),
});
export type DeviceResponse = z.infer<typeof DeviceResponseSchema>;

export const NotificationStatusSchema = z.enum(NOTIFICATION_STATUSES);

export const ImageUrlSchema = z
  .string()
  .url('Must be a valid URL')
  .refine(
    (url) => {
      try {
        // FCM can only fetch public HTTPS images. http:// and data: URLs
        // (including localhost MinIO URLs) are rejected: use S3_PUBLIC_BASE_URL
        // with a public HTTPS endpoint for image delivery.
        return new URL(url).protocol === 'https:';
      } catch {
        return false;
      }
    },
    {
      message: 'Image URL must be a public HTTPS URL',
    }
  );

// export const UploadImageResponseSchema = z.object({
//   url: z.string().url('Must be a valid URL'),
// });
// export type UploadImageResponse = z.infer<typeof UploadImageResponseSchema>;

// ---------------------------------------------------------------------------
// Image library rows (005)
//
// One row per object in the bucket. `expiresAt` is the ONLY retention rule:
// null means the image is kept until an operator deletes it, which is why the
// panel never destroys anything on its own. `key` is the identity — adoption
// from a bucket listing only yields keys — while `url` is stored frozen so a
// later change to S3_PUBLIC_BASE_URL cannot rewrite the URL that old
// notification rows point at.
// ---------------------------------------------------------------------------

export const ImageSchema = z.object({
  id: z.string().uuid(),
  key: z.string().min(1),
  url: z.string().url('Must be a valid URL'),
  contentType: z.string().min(1),
  sizeBytes: z.number().int().nonnegative().nullable(),
  expiresAt: z.string().datetime().nullable(),
  pinned: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ImagePublic = z.infer<typeof ImageSchema>;

export const ListImagesResponseSchema = z.object({
  images: z.array(ImageSchema),
  total: z.number().int().nonnegative(),
});

/**
 * `expiresAt: null` CLEARS the deadline and removes the queued delete job.
 * Unknown fields are rejected so a mis-cased `expiresat` is a loud 422 rather
 * than a PATCH that quietly does nothing. An empty object is rejected by the
 * route, not here, because "at least one field" needs both keys inspected.
 */
export const UpdateImageBodySchema = z.strictObject({
  expiresAt: z.string().datetime().nullable().optional(),
  pinned: z.boolean().optional(),
});
export type UpdateImageBody = z.infer<typeof UpdateImageBodySchema>;

/** The optional `expiresInHours` multipart field. Membership is enforced. */
export const UploadImageExpiryFieldSchema = z
  .number()
  .int('Cleanup interval must be a whole number of hours')
  .refine((hours) => (IMAGE_CLEANUP_PRESET_HOURS as readonly number[]).includes(hours), {
    message: `Cleanup interval must be one of: ${IMAGE_CLEANUP_PRESET_HOURS.join(', ')} hours`,
  });

export const UploadImageResponseSchema = z.object({
  url: z.string().url('Must be a valid URL'),
  image: ImageSchema,
});
export type UploadImageResponse = z.infer<typeof UploadImageResponseSchema>;

// ---------------------------------------------------------------------------
// FCM topic names (P3-C)
// ---------------------------------------------------------------------------

/**
 * An FCM topic name, WITHOUT the `/topics/` prefix.
 *
 * Operators routinely paste the prefixed form straight from the Firebase
 * console, so the prefix is STRIPPED rather than rejected. Length and charset
 * are validated after stripping, which also rejects a bare `/topics/`.
 */
export const TopicSchema = z
  .string()
  .trim()
  .transform((value) =>
    value.toLowerCase().startsWith(FCM_TOPIC_PREFIX)
      ? value.slice(FCM_TOPIC_PREFIX.length)
      : value
  )
  .refine(
    (topic) =>
      topic.length >= FCM_TOPIC_MIN_LENGTH &&
      topic.length <= FCM_TOPIC_MAX_LENGTH &&
      FCM_TOPIC_PATTERN.test(topic),
    {
      message: `Topic must be ${FCM_TOPIC_MIN_LENGTH}-${FCM_TOPIC_MAX_LENGTH} characters using only letters, numbers, '-', '_', '.', '~' or '%'`,
    }
  );
export type Topic = z.infer<typeof TopicSchema>;

/** One delivery target: a Firebase app, addressed by tokens or by one topic. */
export const NotificationTargetSchema = z.object({
  appId: z.string().uuid(),
  // Omitted or empty topic = all stored tokens of that app (multicast).
  topic: TopicSchema.optional(),
});
export type NotificationTargetInput = z.input<typeof NotificationTargetSchema>;

/**
 * Normalized target as the wire and the service consume it: `topic` is
 * omitted entirely for an all-tokens target, never sent as null.
 */
export interface ResolvedNotificationTarget {
  appId: string;
  topic?: string;
}

const CreateNotificationBaseSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  body: z.string().min(1, 'Body is required').max(4096),
  imageUrl: ImageUrlSchema.optional().nullable().or(z.literal('')),
  data: z.record(z.string(), z.string()).optional().default({}),
  // Preferred shape (P3-C): per-app delivery target.
  targets: z.array(NotificationTargetSchema).optional(),
  // Deprecated shorthand: appIds[] means "all stored tokens of these apps".
  // Still accepted so existing callers keep working, normalized to targets.
  appIds: z.array(z.string().uuid()).optional(),
  sendAt: z.string().datetime({ offset: true }).optional(),
}).superRefine((data, ctx) => {
  if (data.targets !== undefined && data.appIds !== undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Provide either targets or appIds, not both',
      path: ['targets'],
    });
    return;
  }

  // Scheduled sends must target the future. A 60s grace window absorbs
  // operator / server clock skew; anything older is a past datetime.
  if (data.sendAt !== undefined) {
    const sendAtMs = Date.parse(data.sendAt);
    if (!Number.isNaN(sendAtMs) && sendAtMs <= Date.now() - 60_000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'sendAt must be a future datetime',
        path: ['sendAt'],
      });
    }
  }
});

/**
 * Normalized create-notification body.
 *
 * Accepts `targets: [{ appId, topic? }]` (preferred) or the deprecated
 * `appIds: string[]` shorthand, never both. Output always carries `targets`
 * with `topic` normalized to `string | null`, and rejects duplicate appIds —
 * one notification addresses each Firebase app exactly once.
 */
export const CreateNotificationRequestSchema = CreateNotificationBaseSchema.transform(
  (
    data,
    ctx
  ): Omit<z.output<typeof CreateNotificationBaseSchema>, 'targets'> & {
    targets: ResolvedNotificationTarget[];
  } => {
    const rawTargets: NotificationTargetInput[] =
      data.targets ?? (data.appIds ?? []).map((appId) => ({ appId }));

    if (rawTargets.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one target app must be selected',
        path: ['targets'],
      });
      return { ...data, targets: [] };
    }

    const seen = new Set<string>();
    const targets: ResolvedNotificationTarget[] = [];

    for (const [index, target] of rawTargets.entries()) {
      if (seen.has(target.appId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate target app "${target.appId}": each app may appear once per notification`,
          path: ['targets', index, 'appId'],
        });
        continue;
      }
      seen.add(target.appId);
      const topic = target.topic?.trim();
      // All-tokens targets carry no topic key at all, so the wire never sends
      // `topic: null`. The repository maps "absent" to SQL NULL.
      if (topic && topic.length > 0) {
        targets.push({ appId: target.appId, topic });
      } else {
        targets.push({ appId: target.appId });
      }
    }

    return { ...data, targets };
  }
);

export type CreateNotificationRequest = z.infer<typeof CreateNotificationRequestSchema>;
export type CreateNotificationInput = z.input<typeof CreateNotificationRequestSchema>;

export const NotificationResponseSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  body: z.string(),
  imageUrl: z.string().nullable().optional(),
  status: NotificationStatusSchema,
  data: z.record(z.string(), z.string()),
  targetAppIds: z.array(z.string().uuid()),
  sendAt: z.string().datetime({ offset: true }).nullable().optional(),
  cancelledAt: z.string().datetime({ offset: true }).nullable().optional(),
  createdAt: z.string().datetime(),
});
export type NotificationResponse = z.infer<typeof NotificationResponseSchema>;

// Byte length helper that works in Node and browsers (shared is imported by web).
function utf8ByteLength(value: string): number {
  if (typeof Buffer !== 'undefined' && typeof Buffer.byteLength === 'function') {
    return Buffer.byteLength(value, 'utf8');
  }
  return new TextEncoder().encode(value).length;
}

export const TemplateDataSchema = z
  .record(z.string(), z.string())
  .optional()
  .default({})
  .superRefine((data, ctx) => {
    const serialized = JSON.stringify(data ?? {});
    if (utf8ByteLength(serialized) > NOTIFICATION_DATA_MAX_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Data payload size exceeds ${NOTIFICATION_DATA_MAX_BYTES} bytes limit`,
      });
    }
  });
export type TemplateData = z.infer<typeof TemplateDataSchema>;

export const UpsertTemplateBodySchema = z.object({
  name: z.string().min(1, 'Template name is required').max(255),
  title: z.string().min(1, 'Title is required').max(255),
  body: z.string().min(1, 'Body is required').max(4096),
  imageUrl: ImageUrlSchema.optional().nullable().or(z.literal('')),
  data: TemplateDataSchema,
});
export type UpsertTemplateBody = z.infer<typeof UpsertTemplateBodySchema>;
export type UpsertTemplateInput = z.input<typeof UpsertTemplateBodySchema>;

export const UpdateTemplateBodySchema = UpsertTemplateBodySchema.partial();
export type UpdateTemplateBody = z.infer<typeof UpdateTemplateBodySchema>;
export type UpdateTemplateInput = z.input<typeof UpdateTemplateBodySchema>;

export const TemplatePublicSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  title: z.string(),
  body: z.string(),
  imageUrl: z.string().nullable().optional(),
  data: z.record(z.string(), z.string()),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type TemplatePublic = z.infer<typeof TemplatePublicSchema>;

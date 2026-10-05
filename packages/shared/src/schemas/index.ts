import { z } from 'zod';
import { NOTIFICATION_STATUSES, DEVICE_PLATFORMS, USER_ROLES, NOTIFICATION_DATA_MAX_BYTES } from '../constants';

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

export const UploadImageResponseSchema = z.object({
  url: z.string().url('Must be a valid URL'),
});
export type UploadImageResponse = z.infer<typeof UploadImageResponseSchema>;

export const CreateNotificationRequestSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  body: z.string().min(1, 'Body is required').max(4096),
  imageUrl: ImageUrlSchema.optional().nullable().or(z.literal('')),
  data: z.record(z.string(), z.string()).optional().default({}),
  appIds: z.array(z.string().uuid()).min(1, 'At least one target app must be selected'),
  sendAt: z.string().datetime({ offset: true }).optional(),
}).superRefine((data, ctx) => {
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

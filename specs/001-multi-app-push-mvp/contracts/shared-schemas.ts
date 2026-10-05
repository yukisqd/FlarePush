// Shared Zod Schema Contracts (packages/shared/src/schemas.ts)
import { z } from 'zod';

export const UserRoleSchema = z.enum(['admin', 'super-admin']);

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const UserResponseSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: UserRoleSchema,
  createdAt: z.string().datetime(),
});

export const ServiceAccountJsonSchema = z.object({
  type: z.literal('service_account').optional(),
  project_id: z.string().min(1, 'project_id is required'),
  private_key: z.string().min(1, 'private_key is required'),
  client_email: z.string().email('client_email must be a valid email'),
  private_key_id: z.string().optional(),
  client_id: z.string().optional(),
}).passthrough();

export const CreateAppRequestSchema = z.object({
  name: z.string().min(1).max(255),
  firebaseProjectId: z.string().min(1).max(255),
  serviceAccountJson: z.string().refine((val) => {
    try {
      const parsed = JSON.parse(val);
      return ServiceAccountJsonSchema.safeParse(parsed).success;
    } catch {
      return false;
    }
  }, { message: 'Invalid Google Service Account JSON' }),
});

export const UpdateAppRequestSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  isActive: z.boolean().optional(),
});

export const AppResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  firebaseProjectId: z.string(),
  isActive: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const DevicePlatformSchema = z.enum(['android', 'ios', 'web']);

export const RegisterDeviceRequestSchema = z.object({
  appId: z.string().uuid(),
  token: z.string().min(10),
  platform: DevicePlatformSchema,
  metadata: z.record(z.unknown()).optional().default({}),
});

export const DeviceResponseSchema = z.object({
  id: z.string().uuid(),
  appId: z.string().uuid(),
  maskedToken: z.string(),
  platform: DevicePlatformSchema,
  lastSeen: z.string().datetime(),
  createdAt: z.string().datetime(),
});

export const NotificationStatusSchema = z.enum(['queued', 'completed', 'partial', 'failed']);

export const CreateNotificationRequestSchema = z.object({
  title: z.string().min(1).max(255),
  body: z.string().min(1).max(4096),
  data: z.record(z.string()).optional().default({}),
  appIds: z.array(z.string().uuid()).min(1, 'At least one target app must be selected'),
});

export const DeliveryResultSchema = z.object({
  id: z.string().uuid(),
  appId: z.string().uuid(),
  appName: z.string(),
  successCount: z.number().int().nonnegative(),
  failureCount: z.number().int().nonnegative(),
  error: z.record(z.unknown()).nullable(),
  createdAt: z.string().datetime(),
});

export const NotificationDetailResponseSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  body: z.string(),
  status: NotificationStatusSchema,
  data: z.record(z.string()),
  targets: z.array(AppResponseSchema),
  deliveries: z.array(DeliveryResultSchema),
  createdAt: z.string().datetime(),
});

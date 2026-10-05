import { Elysia } from 'elysia';
import { deviceService } from '../services/device.service';
import { DEVICE_PLATFORMS, RegisterDeviceRequestSchema } from '@flare/shared';

export const deviceRoutes = new Elysia({ prefix: '/devices' })
  .get('/', async ({ query, set }) => {
    const appId = query.appId as string;
    if (!appId) {
      set.status = 422;
      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'appId query parameter is required',
        },
      };
    }

    const platform = query.platform as string | undefined;
    if (platform && !(DEVICE_PLATFORMS as readonly string[]).includes(platform)) {
      set.status = 422;
      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: `Invalid platform. Allowed values: ${DEVICE_PLATFORMS.join(', ')}`,
        },
      };
    }
    const limit = query.limit ? parseInt(query.limit as string, 10) : 50;
    const offset = query.offset ? parseInt(query.offset as string, 10) : 0;

    try {
      const result = await deviceService.listDevices(appId, {
        platform,
        limit,
        offset,
      });
      return result;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to retrieve devices';
      if (message.includes('not found')) {
        set.status = 404;
        return {
          error: {
            code: 'NOT_FOUND',
            message,
          },
        };
      }
      set.status = 500;
      return {
        error: {
          code: 'SERVER_ERROR',
          message,
        },
      };
    }
  })
  .post('/register', async ({ body, set }) => {
    const parseResult = RegisterDeviceRequestSchema.safeParse(body);
    if (!parseResult.success) {
      set.status = 422;
      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid device registration data',
          issues: parseResult.error.flatten(),
        },
      };
    }

    try {
      const { device, isNew } = await deviceService.registerDevice(parseResult.data);
      set.status = isNew ? 201 : 200;
      return { device };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to register device';
      if (message.includes('not found')) {
        set.status = 404;
        return {
          error: {
            code: 'NOT_FOUND',
            message,
          },
        };
      }
      set.status = 422;
      return {
        error: {
          code: 'REGISTRATION_FAILED',
          message,
        },
      };
    }
  })
  // Alias POST / to /register
  .post('/', async (ctx) => {
    return ctx.redirect('/api/v1/devices/register', 307);
  })
  .delete('/:id', async ({ params: { id }, set }) => {
    const deleted = await deviceService.deleteDevice(id);
    if (!deleted) {
      set.status = 404;
      return {
        error: {
          code: 'NOT_FOUND',
          message: `Device token with ID "${id}" was not found`,
        },
      };
    }

    return { success: true };
  });

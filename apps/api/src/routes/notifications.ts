import { Elysia } from 'elysia';
import { notificationService } from '../services/notification.service';
import { authPlugin } from '../plugins/auth';
import { CreateNotificationRequestSchema } from '@flare/shared';

export const notificationRoutes = new Elysia({ prefix: '/notifications' })
  .use(authPlugin)
  .get('/', async ({ query }) => {
    const limit = query.limit ? parseInt(query.limit as string, 10) : 20;
    const offset = query.offset ? parseInt(query.offset as string, 10) : 0;

    return await notificationService.listNotifications({ limit, offset });
  })
  .post('/', async ({ body, user, set }) => {
    const parseResult = CreateNotificationRequestSchema.safeParse(body);
    if (!parseResult.success) {
      set.status = 422;
      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid notification payload',
          issues: parseResult.error.flatten(),
        },
      };
    }

    const userId = user?.id || '00000000-0000-0000-0000-000000000000';

    try {
      const result = await notificationService.dispatchNotification(parseResult.data, userId);
      set.status = 202; // Non-blocking accepted response
      return result;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to dispatch notification';
      set.status = 422;
      return {
        error: {
          code: 'DISPATCH_FAILED',
          message,
        },
      };
    }
  })
  .get('/:id', async ({ params: { id }, set }) => {
    const item = await notificationService.getNotificationDetail(id);
    if (!item) {
      set.status = 404;
      return {
        error: {
          code: 'NOT_FOUND',
          message: `Notification with ID "${id}" was not found`,
        },
      };
    }

    return { notification: item };
  });

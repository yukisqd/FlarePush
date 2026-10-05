import { Elysia } from 'elysia';
import { notificationService, InactiveTargetsError } from '../services/notification.service';
import { authPlugin } from '../plugins/auth';
import { CreateNotificationRequestSchema } from '@flare/shared';

export const notificationRoutes = new Elysia({ prefix: '/notifications' })
  .use(authPlugin)
  .get('/', async ({ query }) => {
    const limit = query.limit ? parseInt(query.limit as string, 10) : 20;
    const offset = query.offset ? parseInt(query.offset as string, 10) : 0;
    const status = typeof query.status === 'string' && query.status ? query.status : undefined;

    return await notificationService.listNotifications({ limit, offset, status });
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
      // Scheduled path includes sendAt; immediate path shape is unchanged.
      if (result.status === 'scheduled') {
        return {
          id: result.notificationId,
          notificationId: result.notificationId,
          status: result.status,
          sendAt: result.sendAt,
        };
      }
      return result;
    } catch (err: unknown) {
      // Unknown/inactive target apps fail the whole send with 422 and the
      // offending ids — never a silent drop (AGENTS.md §12).
      if (err instanceof InactiveTargetsError) {
        set.status = 422;
        return {
          error: {
            code: 'INACTIVE_TARGET_APPS',
            message: err.message,
            issues: [{ path: ['targets'], inactiveAppIds: err.inactiveAppIds }],
          },
        };
      }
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
  .post('/:id/cancel', async ({ params: { id }, set }) => {
    try {
      const outcome = await notificationService.cancelScheduledNotification(id);
      if (outcome === 'missing') {
        set.status = 404;
        return {
          error: {
            code: 'NOT_FOUND',
            message: `Notification with ID "${id}" was not found`,
          },
        };
      }
      if (outcome === 'conflict') {
        set.status = 409;
        return {
          error: {
            code: 'CONFLICT',
            message: `Notification with ID "${id}" is not scheduled and cannot be cancelled`,
          },
        };
      }
      return outcome;
    } catch {
      set.status = 500;
      return {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to cancel scheduled notification',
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

import { Elysia, t } from 'elysia';
import { appService } from '../services/app.service';
import {
  CreateAppRequestSchema,
  UpdateAppRequestSchema,
} from '@flare/shared';

export const appRoutes = new Elysia({ prefix: '/apps' })
  .get('/', async () => {
    const apps = await appService.listApps();
    return { apps };
  })
  .post('/', async ({ body, set }) => {
    const parseResult = CreateAppRequestSchema.safeParse(body);
    if (!parseResult.success) {
      set.status = 422;
      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid application registration data',
          issues: parseResult.error.flatten(),
        },
      };
    }

    try {
      const app = await appService.createApp(parseResult.data);
      set.status = 201;
      return { app };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to register app';
      if (message.includes('already registered')) {
        set.status = 409;
        return {
          error: {
            code: 'CONFLICT',
            message,
          },
        };
      }
      set.status = 422;
      return {
        error: {
          code: 'INVALID_CREDENTIALS',
          message,
        },
      };
    }
  })
  .get('/:id', async ({ params: { id }, set }) => {
    const app = await appService.getAppById(id);
    if (!app) {
      set.status = 404;
      return {
        error: {
          code: 'NOT_FOUND',
          message: `Application with ID "${id}" was not found`,
        },
      };
    }
    return { app };
  })
  .patch('/:id', async ({ params: { id }, body, set }) => {
    const parseResult = UpdateAppRequestSchema.safeParse(body);
    if (!parseResult.success) {
      set.status = 422;
      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid update parameters',
          issues: parseResult.error.flatten(),
        },
      };
    }

    const app = await appService.updateApp(id, parseResult.data);
    if (!app) {
      set.status = 404;
      return {
        error: {
          code: 'NOT_FOUND',
          message: `Application with ID "${id}" was not found`,
        },
      };
    }

    return { app };
  })
  .delete('/:id', async ({ params: { id }, set }) => {
    const deleted = await appService.deleteApp(id);
    if (!deleted) {
      set.status = 404;
      return {
        error: {
          code: 'NOT_FOUND',
          message: `Application with ID "${id}" was not found`,
        },
      };
    }

    return { success: true };
  });

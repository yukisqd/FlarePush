import { Elysia } from 'elysia';
import { z } from 'zod';
import { templateService } from '../services/template.service';
import { authPlugin } from '../plugins/auth';
import { UpsertTemplateBodySchema, UpdateTemplateBodySchema } from '@flare/shared';

const TemplateIdParamsSchema = z.object({
  id: z.string().uuid('Invalid template ID'),
});

function validationError(set: { status?: number | string }, message: string, issues: unknown) {
  set.status = 422;
  return {
    error: {
      code: 'VALIDATION_ERROR',
      message,
      issues,
    },
  };
}

function notFound(set: { status?: number | string }, id: string) {
  set.status = 404;
  return {
    error: {
      code: 'NOT_FOUND',
      message: `Template with ID "${id}" was not found`,
    },
  };
}

function internalError(set: { status?: number | string }) {
  set.status = 500;
  return {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Failed to process template request',
    },
  };
}

export const templateRoutes = new Elysia({ prefix: '/templates' })
  .use(authPlugin)
  .post('/', async ({ body, user, set }) => {
    const parseResult = UpsertTemplateBodySchema.safeParse(body);
    if (!parseResult.success) {
      return validationError(set, 'Invalid template payload', parseResult.error.flatten());
    }

    try {
      const userId = user?.id || '00000000-0000-0000-0000-000000000000';
      const template = await templateService.createTemplate(parseResult.data, userId);
      set.status = 201;
      return { template };
    } catch {
      return internalError(set);
    }
  })
  .get('/', async ({ query, set }) => {
    const limit = query.limit ? parseInt(query.limit as string, 10) : 20;
    const offset = query.offset ? parseInt(query.offset as string, 10) : 0;

    try {
      const result = await templateService.listTemplates({ limit, offset });
      return result;
    } catch {
      return internalError(set);
    }
  })
  .get('/:id', async ({ params: { id }, set }) => {
    const idCheck = TemplateIdParamsSchema.safeParse({ id });
    if (!idCheck.success) {
      return notFound(set, id);
    }

    try {
      const template = await templateService.getTemplateById(id);
      if (!template) {
        return notFound(set, id);
      }
      return { template };
    } catch {
      return internalError(set);
    }
  })
  .patch('/:id', async ({ params: { id }, body, set }) => {
    const idCheck = TemplateIdParamsSchema.safeParse({ id });
    if (!idCheck.success) {
      return notFound(set, id);
    }

    const parseResult = UpdateTemplateBodySchema.safeParse(body);
    if (!parseResult.success) {
      return validationError(set, 'Invalid template update payload', parseResult.error.flatten());
    }

    if (Object.keys(parseResult.data).length === 0) {
      return validationError(set, 'At least one field must be provided for update', {
        formErrors: ['Empty update payload'],
        fieldErrors: {},
      });
    }

    try {
      const template = await templateService.updateTemplate(id, parseResult.data);
      if (!template) {
        return notFound(set, id);
      }
      return { template };
    } catch {
      return internalError(set);
    }
  })
  .delete('/:id', async ({ params: { id }, set }) => {
    const idCheck = TemplateIdParamsSchema.safeParse({ id });
    if (!idCheck.success) {
      return notFound(set, id);
    }

    try {
      const deleted = await templateService.deleteTemplate(id);
      if (!deleted) {
        return notFound(set, id);
      }
      return { success: true };
    } catch {
      return internalError(set);
    }
  });

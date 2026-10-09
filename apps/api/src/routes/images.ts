import { Elysia } from 'elysia';
import { z } from 'zod';
import { UpdateImageBodySchema } from '@flare/shared';
import { imageService } from '../services/image.service';
import { authPlugin } from '../plugins/auth';
import { internalError, notFound, validationError } from './http-errors';

const ImageIdParamsSchema = z.object({ id: z.string().uuid('Invalid image ID') });

/** `?expiring=true` means "has an armed deadline". Anything else is unfiltered. */
const parseBoolean = (raw: unknown): boolean | undefined => {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (raw === true || raw === 'true') return true;
  if (raw === false || raw === 'false') return false;
  return undefined;
};

export const imageRoutes = new Elysia({ prefix: '/images' })
  .use(authPlugin)

  .get('/', async ({ query, set }) => {
    try {
      const limit = query.limit ? Number.parseInt(String(query.limit), 10) : 20;
      const offset = query.offset ? Number.parseInt(String(query.offset), 10) : 0;
      const result = await imageService.listImages({
        limit: Number.isFinite(limit) ? limit : 20,
        offset: Number.isFinite(offset) ? offset : 0,
        expiring: parseBoolean(query.expiring),
        pinned: parseBoolean(query.pinned),
      });
      return result;
    } catch {
      return internalError(set, 'Failed to process image request');
    }
  })

  .get('/:id', async ({ params, set }) => {
    const parsed = ImageIdParamsSchema.safeParse(params);
    if (!parsed.success) return validationError(set, 'Invalid image id', parsed.error.issues);
    try {
      const image = await imageService.getImage(parsed.data.id);
      if (!image) return notFound(set, 'Image', parsed.data.id);
      return { image };
    } catch {
      return internalError(set, 'Failed to process image request');
    }
  })

  .patch('/:id', async ({ params, body, set }) => {
    const parsedId = ImageIdParamsSchema.safeParse(params);
    if (!parsedId.success) return validationError(set, 'Invalid image id', parsedId.error.issues);
    const parsedBody = UpdateImageBodySchema.safeParse(body);
    if (!parsedBody.success) return validationError(set, 'Invalid image update', parsedBody.error.issues);
    // An empty PATCH is a client bug worth surfacing, not a silent 200.
    if (Object.keys(parsedBody.data).length === 0) {
      return validationError(set, 'Empty update payload', []);
    }

    try {
      const { expiresAt, pinned } = parsedBody.data;
      let image = await imageService.getImage(parsedId.data.id);
      if (!image) return notFound(set, 'Image', parsedId.data.id);
      if (expiresAt !== undefined) {
        const updated = await imageService.setExpiry(image.id, expiresAt ? new Date(expiresAt) : null);
        if (!updated) return notFound(set, 'Image', parsedId.data.id);
        image = updated;
      }
      if (pinned !== undefined) {
        const updated = await imageService.setPinned(image.id, pinned);
        if (!updated) return notFound(set, 'Image', parsedId.data.id);
        image = updated;
      }
      return { image };
    } catch {
      return internalError(set, 'Failed to process image request');
    }
  })

  .delete('/:id', async ({ params, set }) => {
    const parsed = ImageIdParamsSchema.safeParse(params);
    if (!parsed.success) return validationError(set, 'Invalid image id', parsed.error.issues);
    try {
      const result = await imageService.deleteImage(parsed.data.id);
      if (result === 'missing') return notFound(set, 'Image', parsed.data.id);
      return { deleted: true };
    } catch {
      return internalError(set, 'Failed to process image request');
    }
  })

  .post('/sync', async ({ set }) => {
    try {
      return await imageService.syncFromBucket();
    } catch {
      return internalError(set, 'Failed to process image request');
    }
  });

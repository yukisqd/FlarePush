import { Elysia } from 'elysia';
import { UploadImageExpiryFieldSchema } from '@flare/shared';
import { authPlugin } from '../plugins/auth';
import {
  uploadService,
  UploadFailedError,
  UploadValidationError,
} from '../services/upload.service';
import { validationError as sharedValidationError } from './http-errors';

function validationError(set: any, message: string, issues: unknown) {
  sharedValidationError(set, message, issues as any);
  return set.body;
}

export const uploadRoutes = new Elysia({ prefix: '/upload' })
  .use(authPlugin)
  .post('/image', async ({ request, set }) => {
    let form: FormData | null = null;
    try {
      form = await request.formData();
    } catch {
      form = null;
    }

    const file = form?.get('file');
    if (!(file instanceof File)) {
      set.status = 422;
      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Missing image file in multipart field "file"',
        },
      };
    }

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const rawExpiry = form?.get('expiresInHours');
      let expiresInHours: number | undefined;
      if (rawExpiry !== null && rawExpiry !== undefined) {
        if (typeof rawExpiry !== 'string') {
          return validationError(set, 'Invalid image cleanup interval', [{ message: 'Expected string for expiresInHours' }]);
        }
        const trimmed = rawExpiry.trim();
        if (trimmed !== '') {
          const parsed = UploadImageExpiryFieldSchema.safeParse(Number(trimmed));
          if (!parsed.success) {
            return validationError(set, 'Invalid image cleanup interval', parsed.error.issues);
          }
          expiresInHours = parsed.data;
        }
      }

      const result = await uploadService.uploadImage(
        { bytes, contentType: file.type, size: bytes.byteLength },
        { expiresInHours },
      );
      set.status = 200;
      return result;
    } catch (err: unknown) {
      if (err instanceof UploadValidationError) {
        set.status = 422;
        return {
          error: {
            code: 'VALIDATION_ERROR',
            message: err.message,
          },
        };
      }
      if (err instanceof UploadFailedError) {
        set.status = 500;
        return {
          error: {
            code: 'UPLOAD_FAILED',
            message: err.message,
          },
        };
      }
      set.status = 500;
      return {
        error: {
          code: 'UPLOAD_FAILED',
          message: 'Image upload failed, please retry',
        },
      };
    }
  });

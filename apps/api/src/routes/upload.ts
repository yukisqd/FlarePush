import { Elysia } from 'elysia';
import { authPlugin } from '../plugins/auth';
import {
  uploadService,
  UploadFailedError,
  UploadValidationError,
} from '../services/upload.service';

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
      const result = await uploadService.uploadImage({
        bytes,
        contentType: file.type,
        size: bytes.byteLength,
      });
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

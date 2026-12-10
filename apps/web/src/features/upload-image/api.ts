import { apiFetch } from '../../shared/api/client';
import type { UploadImageResponse } from '@flare/shared';

export async function uploadImage(
  file: File,
  options: { expiresInHours?: number } = {},
): Promise<UploadImageResponse> {
  const form = new FormData();
  form.append('file', file);
  if (options.expiresInHours !== undefined) {
    form.append('expiresInHours', String(options.expiresInHours));
  }
  return apiFetch<UploadImageResponse>('/api/v1/upload/image', { method: 'POST', body: form });
}

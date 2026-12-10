import type { ImagePublic, UpdateImageBody } from '@flare/shared';
import { apiFetch } from '../../shared/api/client';

export interface ListImagesParams {
  limit?: number;
  offset?: number;
  expiring?: boolean;
  pinned?: boolean;
}

export const fetchImages = (params: ListImagesParams = {}) =>
  apiFetch<{ images: ImagePublic[]; total: number }>('/api/v1/images', { query: params });

export const fetchImageById = async (id: string): Promise<ImagePublic> => {
  const res = await apiFetch<{ image: ImagePublic }>(`/api/v1/images/${id}`);
  return res.image;
};

export const updateImage = async (id: string, input: UpdateImageBody): Promise<ImagePublic> => {
  const res = await apiFetch<{ image: ImagePublic }>(`/api/v1/images/${id}`, {
    method: 'PATCH',
    body: input,
  });
  return res.image;
};

export const deleteImage = (id: string) =>
  apiFetch<{ deleted: true }>(`/api/v1/images/${id}`, { method: 'DELETE' });

export const syncImages = () =>
  apiFetch<{ imported: number; total: number }>('/api/v1/images/sync', { method: 'POST' });

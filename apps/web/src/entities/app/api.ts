import { apiFetch } from '../../shared/api/client';
import type { AppResponse, CreateAppInput, UpdateAppRequest } from '@flare/shared';

export async function fetchApps(): Promise<AppResponse[]> {
  const data = await apiFetch<{ apps: AppResponse[] }>('/api/v1/apps');
  return data.apps;
}

export async function fetchAppById(id: string): Promise<AppResponse> {
  const data = await apiFetch<{ app: AppResponse }>(`/api/v1/apps/${id}`);
  return data.app;
}

export async function createApp(input: CreateAppInput): Promise<AppResponse> {
  const data = await apiFetch<{ app: AppResponse }>('/api/v1/apps', {
    method: 'POST',
    body: input,
  });
  return data.app;
}

export async function updateApp(id: string, input: UpdateAppRequest): Promise<AppResponse> {
  const data = await apiFetch<{ app: AppResponse }>(`/api/v1/apps/${id}`, {
    method: 'PATCH',
    body: input,
  });
  return data.app;
}

export async function deleteApp(id: string): Promise<void> {
  await apiFetch(`/api/v1/apps/${id}`, {
    method: 'DELETE',
  });
}

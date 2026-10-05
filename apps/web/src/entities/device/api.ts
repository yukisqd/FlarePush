import { apiFetch } from '../../shared/api/client';
import type { DeviceResponse, RegisterDeviceInput } from '@flare/shared';

export interface DeviceListParams {
  appId: string;
  platform?: string;
  limit?: number;
  offset?: number;
}

export async function fetchDevices(
  params: DeviceListParams
): Promise<{ devices: DeviceResponse[]; total: number }> {
  const query: Record<string, string | number> = {
    appId: params.appId,
  };
  if (params.platform) query.platform = params.platform;
  if (params.limit !== undefined) query.limit = params.limit;
  if (params.offset !== undefined) query.offset = params.offset;

  return apiFetch<{ devices: DeviceResponse[]; total: number }>('/api/v1/devices', {
    query,
  });
}

export async function registerDevice(
  input: RegisterDeviceInput
): Promise<{ device: DeviceResponse }> {
  return apiFetch<{ device: DeviceResponse }>('/api/v1/devices/register', {
    method: 'POST',
    body: input,
  });
}

export async function deleteDevice(id: string): Promise<void> {
  await apiFetch(`/api/v1/devices/${id}`, {
    method: 'DELETE',
  });
}

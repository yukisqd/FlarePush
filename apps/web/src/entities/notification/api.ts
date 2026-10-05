import { apiFetch } from '../../shared/api/client';
import type { CreateNotificationInput } from '@flare/shared';

export interface DispatchNotificationResponse {
  id?: string;
  notificationId: string;
  status: string;
  sendAt?: string;
}

export interface NotificationDetail {
  id: string;
  title: string;
  body: string;
  imageUrl?: string | null;
  data: Record<string, string>;
  status: string;
  sendAt?: string | null;
  cancelledAt?: string | null;
  targetAppIds: string[];
  targetApps?: Array<{
    id: string;
    name: string;
    firebaseProjectId: string;
    /** Non-null = FCM topic target; null/absent = all stored tokens. */
    topic?: string | null;
  }>;
  /** Snapshotted delivery targets (P3-C). */
  targets?: Array<{ appId: string; topic?: string | null }>;
  createdAt: string;
  deliveries: Array<{
    id: string;
    appId: string;
    appName?: string;
    firebaseProjectId?: string;
    successCount: number;
    failureCount: number;
    error: any;
    createdAt: string;
  }>;
}

export async function sendNotification(
  input: CreateNotificationInput
): Promise<DispatchNotificationResponse> {
  return apiFetch<DispatchNotificationResponse>('/api/v1/notifications', {
    method: 'POST',
    body: input,
  });
}

export async function fetchNotifications(params: {
  limit?: number;
  offset?: number;
} = {}): Promise<{ notifications: any[]; total: number }> {
  return apiFetch<{ notifications: any[]; total: number }>('/api/v1/notifications', {
    query: params,
  });
}

export async function cancelScheduledNotification(id: string): Promise<{
  id: string;
  status: string;
}> {
  return apiFetch<{ id: string; status: string }>(`/api/v1/notifications/${id}/cancel`, {
    method: 'POST',
  });
}

export async function fetchNotificationDetail(
  id: string
): Promise<{ notification: NotificationDetail }> {
  return apiFetch<{ notification: NotificationDetail }>(`/api/v1/notifications/${id}`);
}

import {
  notificationsListSchema,
  type Notification,
} from '@repo/contracts';
import { apiRequest } from './api';

export async function fetchNotifications(): Promise<Notification[]> {
  const response = await apiRequest<unknown>('/api/v1/notifications', {
    redirectOnUnauthorized: false,
  });
  const parsed = notificationsListSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The server returned an unexpected notifications payload');
  }
  return parsed.data.items;
}

export async function markNotificationsRead(ids: string[]): Promise<void> {
  await apiRequest<void>('/api/v1/notifications/read', {
    method: 'POST',
    body: { ids },
  });
}

import {
  followStatusSchema,
  followToggleResponseSchema,
  type FollowStatus,
  type FollowToggleResponse,
} from '@repo/contracts';
import { apiRequest } from './api';

export async function fetchFollowStatus(targetId: string): Promise<FollowStatus> {
  const response = await apiRequest<unknown>(
    `/api/v1/users/${encodeURIComponent(targetId)}/follow-status`,
    { redirectOnUnauthorized: false },
  );
  const parsed = followStatusSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The server returned an unexpected follow status payload');
  }
  return parsed.data;
}

export async function toggleFollow(
  targetId: string,
): Promise<FollowToggleResponse> {
  const response = await apiRequest<unknown>(
    `/api/v1/users/${encodeURIComponent(targetId)}/follow`,
    { method: 'POST' },
  );
  const parsed = followToggleResponseSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The server returned an unexpected follow payload');
  }
  return parsed.data;
}

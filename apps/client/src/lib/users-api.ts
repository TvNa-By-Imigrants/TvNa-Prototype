import { z } from 'zod';
import { apiRequest } from './api';

const userProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  handle: z.string().nullable().optional(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  image: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  followersCount: z.number().nullable().optional(),
  followingCount: z.number().nullable().optional(),
  createdAt: z.string(),
});

export type UserProfile = z.infer<typeof userProfileSchema>;

function parseUserProfile(response: unknown): UserProfile {
  const parsed = userProfileSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The server returned an unexpected user profile payload');
  }
  return parsed.data;
}

export async function fetchUserProfile(id: string): Promise<UserProfile> {
  const response = await apiRequest<{ user: unknown }>(
    `/api/v1/users/${encodeURIComponent(id)}/profile`,
    { redirectOnUnauthorized: false },
  );
  return parseUserProfile(response?.user);
}

export async function updateCurrentUserProfile(
  input: {
    name: string;
    handle?: string;
    image?: string | null;
    imageUploadReceipt?: string;
    bio: string;
    location: string;
  },
): Promise<UserProfile> {
  const response = await apiRequest<{ user: unknown }>('/api/v1/users/me', {
    method: 'PUT',
    body: input,
  });
  return parseUserProfile(response?.user);
}

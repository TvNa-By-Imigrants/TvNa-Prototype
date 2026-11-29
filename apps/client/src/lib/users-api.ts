import { z } from 'zod';
import { apiRequest } from './api';

const userProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  image: z.string().nullable(),
  bio: z.string().nullable(),
  location: z.string().nullable(),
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
  );
  return parseUserProfile(response?.user);
}

export async function updateCurrentUserProfile(
  input: {
    name: string;
    image?: string | null;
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

import {
  postSchema,
  postsQuerySchema,
  type Post,
  type PostsQuery,
} from '@repo/contracts';
import { ERROR_CODES } from '../../common/errors/codes.ts';
import { domainError, type DomainError } from '../shared/errors.ts';
import { err, ok, type Result } from '../shared/result.ts';

export type PostJoinRow = {
  id: string;
  user_id: string;
  title: string;
  description: string;
  image: string;
  photos: string[] | null;
  location: string | null;
  location_url: string | null;
  tags: string[] | null;
  likes_count: number;
  comments_count: number;
  views_count: number;
  shares_count: number;
  created_at: Date | string;
  updated_at: Date | string;
  author_id: string;
  author_name: string;
  author_handle: string | null;
  author_image: string | null;
  author_role: string | null;
  liked_by_user?: boolean | number | null;
};

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function computeLikeToggle(
  currentLikesCount: number,
  alreadyLiked: boolean,
): { nextLiked: boolean; nextLikesCount: number } {
  if (alreadyLiked) {
    return {
      nextLiked: false,
      nextLikesCount: Math.max(0, currentLikesCount - 1),
    };
  }
  return {
    nextLiked: true,
    nextLikesCount: currentLikesCount + 1,
  };
}

export function mapPostRow(
  row: PostJoinRow,
  requestingUserId?: string,
): Result<Post, DomainError> {
  const isLiked =
    requestingUserId != null &&
    (row.liked_by_user === true ||
      row.liked_by_user === 1 ||
      (typeof row.liked_by_user === 'number' && row.liked_by_user > 0));

  const postCandidate = {
    id: row.id,
    userId: row.user_id,
    title: row.title ?? '',
    description: row.description,
    image: row.image ?? '',
    photos: row.photos ?? [],
    location: row.location ?? null,
    locationUrl: row.location_url ?? null,
    tags: row.tags ?? [],
    stats: {
      likes: Number(row.likes_count ?? 0),
      comments: Number(row.comments_count ?? 0),
      views: Number(row.views_count ?? 0),
      shares: Number(row.shares_count ?? 0),
    },
    author: {
      id: row.author_id,
      name: row.author_name,
      handle: row.author_handle ?? null,
      avatar: row.author_image ?? null,
      verified: row.author_role === 'admin',
    },
    liked: isLiked,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };

  const parsed = postSchema.safeParse(postCandidate);
  if (!parsed.success) {
    return err(
      domainError(
        ERROR_CODES.INTERNAL_SERVER_ERROR,
        `Invalid post row in database: ${parsed.error.issues[0]?.message}`,
        500,
      ),
    );
  }

  return ok(parsed.data);
}

export function validatePostsQuery(
  raw: unknown,
): Result<PostsQuery, DomainError> {
  const parsed = postsQuerySchema.safeParse(raw);
  if (!parsed.success) {
    return err(
      domainError(
        ERROR_CODES.VALIDATION_ERROR,
        parsed.error.issues[0]?.message ?? 'Invalid posts query parameters',
        400,
      ),
    );
  }
  return ok(parsed.data);
}

export function calculatePagination(
  total: number,
  page: number,
  limit: number,
): { totalPages: number; validPage: number; offset: number; safeLimit: number } {
  const safeTotal = Math.max(0, total);
  const safeLimit = Math.max(1, limit);
  const totalPages = Math.ceil(safeTotal / safeLimit);
  const validPage = Math.max(1, page);
  const offset = (validPage - 1) * safeLimit;
  return { totalPages, validPage, offset, safeLimit };
}


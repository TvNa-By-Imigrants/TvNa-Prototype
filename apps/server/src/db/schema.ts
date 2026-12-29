import { sql } from 'drizzle-orm';
import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  real,
  jsonb,
  index,
  uniqueIndex,
  check,
} from 'drizzle-orm/pg-core';

// better-auth tables (https://www.better-auth.com/docs/concepts/database)

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  firstName: text('first_name'),
  lastName: text('last_name'),
  email: text('email').unique().notNull(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  bio: text('bio'),
  location: text('location'),
  handle: text('handle').unique(),
  followersCount: integer('followers_count').default(0).notNull(),
  followingCount: integer('following_count').default(0).notNull(),
  role: text('role').default('user').notNull(),
  banned: boolean('banned').default(false),
  banReason: text('ban_reason'),
  banExpires: timestamp('ban_expires'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .references(() => user.id, { onDelete: 'cascade' })
      .notNull(),
    token: text('token').unique().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    impersonatedBy: text('impersonated_by'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('session_user_id_idx').on(t.userId)],
);

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .references(() => user.id, { onDelete: 'cascade' })
      .notNull(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('account_user_id_idx').on(t.userId)],
);

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// The 14 Phnom Penh districts. The migration that creates this table also fills it.
export const area = pgTable('area', {
  district: text('district').primaryKey(),
  districtKm: text('district_km'),
});

// TikTok videos named by place.mentions[].clip_id. jsonb cannot hold a foreign key,
// so a mention may name a clip that is not here.
export const clip = pgTable('clip', {
  clipId: text('clip_id').primaryKey(),
  creator: text('creator'),
  videoUrl: text('video_url'),
  coverUrl: text('cover_url'),
});

export type PlacePhoto = { url: string; source: string | null; credit: string | null };
export type PlaceMention = { clip_id: string; speaker_opinion: string | null };

// Matches the research database's tvna.final_dataset, plus website-only columns
// (name_km, province, rating, reviews_count, is_24_hours, is_partnered, address,
// description, lat, lng, tags) that the research seed never writes, except that it fills
// lat and lng from the Google Maps link while both are empty.
export const place = pgTable(
  'place',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    nameKm: text('name_km'),
    area: text('area')
      .references(() => area.district)
      .notNull(),
    province: text('province').default('Phnom Penh').notNull(),
    category: text('category').array().default([]).notNull(),
    categoryId: text('category_id').notNull(),
    photos: jsonb('photos').$type<PlacePhoto[]>().default([]).notNull(),
    rating: real('rating'),
    reviewsCount: integer('reviews_count'),
    priceRange: text('price_range').array(),
    openingHours: text('opening_hours').array(),
    is24Hours: boolean('is_24_hours').default(false).notNull(),
    isPartnered: boolean('is_partnered').default(false).notNull(),
    address: text('address'),
    description: text('description'),
    lat: real('lat'),
    lng: real('lng'),
    tags: text('tags').array(),
    googleMapsUrl: text('google_maps_url'),
    popularity: integer('popularity'),
    areaDescription: text('area_description').array(),
    menuItems: text('menu_items').array(),
    mentions: jsonb('mentions').$type<PlaceMention[]>().default([]).notNull(),
    // A string keeps the microseconds that a Date would drop.
    publishedAt: timestamp('published_at', { withTimezone: true, mode: 'string' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('place_name_idx').on(t.name),
    index('place_category_id_idx').on(t.categoryId),
    index('place_category_idx').using('gin', t.category),
    index('place_is_partnered_idx').on(t.isPartnered),
  ],
);

export const dayPlan = pgTable(
  'day_plan',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .references(() => user.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    shareTokenHash: text('share_token_hash'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('day_plan_user_id_idx').on(t.userId),
    uniqueIndex('day_plan_share_token_hash_idx').on(t.shareTokenHash),
  ],
);

export const itineraryItem = pgTable(
  'itinerary_item',
  {
    id: text('id').primaryKey(),
    planId: text('plan_id')
      .references(() => dayPlan.id, { onDelete: 'cascade' })
      .notNull(),
    placeId: text('place_id')
      .references(() => place.id, { onDelete: 'restrict' })
      .notNull(),
    position: integer('position').notNull(),
    startTime: text('start_time'),
    endTime: text('end_time'),
    notes: text('notes'),
    tags: text('tags').array().default([]).notNull(),
  },
  (t) => [
    uniqueIndex('itinerary_item_plan_position_idx').on(t.planId, t.position),
    uniqueIndex('itinerary_item_plan_place_idx').on(t.planId, t.placeId),
    check(
      'itinerary_item_start_time_format_check',
      sql`${t.startTime} is null or ${t.startTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`,
    ),
    check(
      'itinerary_item_end_time_format_check',
      sql`${t.endTime} is null or ${t.endTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`,
    ),
    check(
      'itinerary_item_time_range_check',
      sql`${t.startTime} is null or ${t.endTime} is null or ${t.endTime} > ${t.startTime}`,
    ),
  ],
);

export const post = pgTable(
  'post',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .references(() => user.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').default('').notNull(),
    description: text('description').notNull(),
    image: text('image').default('').notNull(),
    photos: text('photos').array().default([]).notNull(),
    location: text('location'),
    locationUrl: text('location_url'),
    tags: text('tags').array().default([]).notNull(),
    likesCount: integer('likes_count').default(0).notNull(),
    commentsCount: integer('comments_count').default(0).notNull(),
    viewsCount: integer('views_count').default(0).notNull(),
    sharesCount: integer('shares_count').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('post_user_id_idx').on(t.userId),
    index('post_created_at_idx').on(t.createdAt),
  ],
);

export const postLike = pgTable(
  'post_like',
  {
    id: text('id').primaryKey(),
    postId: text('post_id')
      .references(() => post.id, { onDelete: 'cascade' })
      .notNull(),
    userId: text('user_id')
      .references(() => user.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('post_like_post_user_idx').on(t.postId, t.userId),
    index('post_like_user_id_idx').on(t.userId),
    index('post_like_post_id_idx').on(t.postId),
  ],
);

export const comment = pgTable(
  'comment',
  {
    id: text('id').primaryKey(),
    postId: text('post_id')
      .references(() => post.id, { onDelete: 'cascade' })
      .notNull(),
    userId: text('user_id')
      .references(() => user.id, { onDelete: 'cascade' })
      .notNull(),
    text: text('text').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('comment_post_id_idx').on(t.postId),
    index('comment_user_id_idx').on(t.userId),
  ],
);

export const notification = pgTable(
  'notification',
  {
    id: text('id').primaryKey(),
    recipientUserId: text('recipient_user_id')
      .references(() => user.id, { onDelete: 'cascade' })
      .notNull(),
    actorUserId: text('actor_user_id')
      .references(() => user.id, { onDelete: 'cascade' })
      .notNull(),
    kind: text('kind').notNull(),
    postId: text('post_id').references(() => post.id, { onDelete: 'cascade' }),
    excerpt: text('excerpt'),
    read: boolean('read').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('notification_recipient_idx').on(t.recipientUserId, t.read)],
);

export const follow = pgTable(
  'follow',
  {
    followerId: text('follower_id')
      .references(() => user.id, { onDelete: 'cascade' })
      .notNull(),
    followingId: text('following_id')
      .references(() => user.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('follow_follower_following_idx').on(t.followerId, t.followingId),
    index('follow_following_idx').on(t.followingId),
  ],
);

export const schema = {
  user,
  session,
  account,
  verification,
  place,
  area,
  clip,
  dayPlan,
  itineraryItem,
  post,
  postLike,
  comment,
  notification,
  follow,
};

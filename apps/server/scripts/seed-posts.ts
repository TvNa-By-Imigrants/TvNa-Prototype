import { eq, sql } from 'drizzle-orm';
import { db } from '../src/database.ts';
import {
  comment,
  follow,
  notification,
  post,
  postLike,
  user,
} from '../src/db/schema.ts';

const CLOUDINARY = 'https://res.cloudinary.com/daqze8ogx/image/upload';

const posts = [
  {
    id: 'post-1',
    userId: 'user-chayy',
    title: '1000 bags of smile',
    description:
      'Tv cadt help ke klas tv kom dek teas ot pyouch pek all nop — come volunteer this weekend with our community!',
    image: `${CLOUDINARY}/v1795371401/mlyjpjlbxmpni0ocrntj.webp`,
    location: 'CADT, Chroy Changvar',
    tags: ['#Community', '#Volunteer', '#PhnomPenh'],
    likes: 210,
    comments: 18,
    views: 2400,
  },
  {
    id: 'post-2',
    userId: 'user-dara',
    title: 'klengofvitage - Russian Market Thrift',
    description: 'Come and thrift for some clothes on the weekend — a lot of heat in the racks!',
    image: `${CLOUDINARY}/v1795371413/wey8blcdq5bsni9y5rkj.webp`,
    location: 'Russian Market (TTP)',
    tags: ['#Vintage', '#Thrift', '#TTP'],
    likes: 154,
    comments: 9,
    views: 1180,
  },
  {
    id: 'post-3',
    userId: 'user-sophea',
    title: 'WalkStreet Riverside',
    description:
      'Tv walk street pherk cocktail jis tuk pel weekend — riverside night vibes hit different.',
    image: `${CLOUDINARY}/v1795371412/rdi1xe1ldmpmrcrhqgg1.webp`,
    location: 'Sisowath Quay',
    tags: ['#Riverside', '#Cocktails', '#Weekend'],
    likes: 98,
    comments: 6,
    views: 860,
  },
  {
    id: 'post-4',
    userId: 'user-ashxioo',
    title: 'Tatsuya Bookstore Cafe Matcha',
    description:
      'Pherk matcha open your macbook listen to CAS on wired earphones and read books — performative boss vibes.',
    image: `${CLOUDINARY}/v1795371423/vntoncedkjvhc511pjtg.webp`,
    location: 'BKK1, Street 240',
    tags: ['#Matcha', '#CoffeeShop', '#StudySpot'],
    likes: 132,
    comments: 11,
    views: 1530,
  },
  {
    id: 'post-5',
    userId: 'user-vichea',
    title: 'Koh Norea Evening Walk',
    description:
      'Evening stroll after assignments and exams — watching the sun dip behind the bridge with zero stress.',
    image: `${CLOUDINARY}/v1795371419/dfshmzkr813k1ylmwuar.webp`,
    location: 'Koh Norea Promenade',
    tags: ['#KohNorea', '#EveningWalk', '#Sunset'],
    likes: 184,
    comments: 15,
    views: 1920,
  },
  {
    id: 'post-6',
    userId: 'user-dara',
    title: 'Kaixin Hotpot with the Squad',
    description:
      'Hotpot zin at Fun Mall. Double-broth setup and endless dipping sauces before a movie night.',
    image: `${CLOUDINARY}/v1795371412/v1s5lmz8pbzd1dl7ll3m.webp`,
    location: 'Fun Mall, Toul Kork',
    tags: ['#Hotpot', '#Dinner', '#FunMall'],
    likes: 230,
    comments: 24,
    views: 2400,
  },
  {
    id: 'post-7',
    userId: 'user-chayy',
    title: 'Coconut Park Cycling Sunday',
    description:
      'Breezy bike track and morning cold brew by the river. Great place to recharge before Monday.',
    image: `${CLOUDINARY}/v1795371403/yshym1x7gt5n7zvuan7i.webp`,
    location: 'Coconut Park, Koh Pich',
    tags: ['#Park', '#Cycling', '#KohPich'],
    likes: 175,
    comments: 12,
    views: 1680,
  },
  {
    id: 'post-8',
    userId: 'user-sophea',
    title: 'Playroom Toul Kork High Score',
    description:
      'Rhythm arcade machines and Mario Kart with friends. AC is icy cold on hot afternoons.',
    image: `${CLOUDINARY}/v1795371420/i8kzpe57cfcn2d4hefms.webp`,
    location: 'Playroom, Toul Kork',
    tags: ['#Arcade', '#Gaming', '#ToulKork'],
    likes: 142,
    comments: 8,
    views: 1350,
  },
];

const comments = [
  { id: 'comment-1', postId: 'post-1', userId: 'user-sophea', text: 'The morning air is so fresh there. Happy to see the community coming together!' },
  { id: 'comment-2', postId: 'post-1', userId: 'user-vichea', text: 'What time does everyone meet? I would love to join.' },
  { id: 'comment-3', postId: 'post-2', userId: 'user-chayy', text: 'Found some great vintage jackets here last time!' },
  { id: 'comment-4', postId: 'post-3', userId: 'user-dara', text: 'The river breeze makes this walk even better at sunset.' },
  { id: 'comment-5', postId: 'post-4', userId: 'user-sophea', text: 'The matcha is lovely and the upstairs seats are great for reading.' },
  { id: 'comment-6', postId: 'post-6', userId: 'user-vichea', text: 'That double-broth is the move, definitely going back.' },
  { id: 'comment-7', postId: 'post-7', userId: 'user-dara', text: 'Perfect way to recharge before Monday.' },
];

const likes = [
  { id: 'like-1', postId: 'post-1', userId: 'user-dara' },
  { id: 'like-2', postId: 'post-2', userId: 'user-chayy' },
  { id: 'like-3', postId: 'post-3', userId: 'user-ashxioo' },
  { id: 'like-4', postId: 'post-4', userId: 'user-vichea' },
  { id: 'like-5', postId: 'post-5', userId: 'user-sophea' },
  { id: 'like-6', postId: 'post-6', userId: 'user-chayy' },
];

async function findAdminId(): Promise<string | null> {
  const email = process.env.ADMIN_EMAIL;
  if (!email) return null;
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);
  return rows[0]?.id ?? null;
}

async function main(): Promise<void> {
  const adminId = await findAdminId();

  const commentCountByPost = new Map<string, number>();
  for (const item of comments) {
    commentCountByPost.set(item.postId, (commentCountByPost.get(item.postId) ?? 0) + 1);
  }

  // 1. Posts
  for (const item of posts) {
    const existing = await db
      .select({ id: post.id })
      .from(post)
      .where(eq(post.id, item.id))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(post).values({
        id: item.id,
        userId: item.userId,
        title: item.title,
        description: item.description,
        image: item.image,
        photos: [item.image],
        location: item.location,
        tags: item.tags,
        likesCount: item.likes,
        commentsCount: commentCountByPost.get(item.id) ?? 0,
        viewsCount: item.views,
        sharesCount: 0,
      });
      console.log(`  + post: ${item.id} (${item.title})`);
    }
  }

  // 2. Comments
  for (const item of comments) {
    await db.insert(comment).values({ ...item }).onConflictDoNothing();
  }

  // 3. Likes
  for (const item of likes) {
    await db.insert(postLike).values({ ...item }).onConflictDoNothing();
  }

  // 4. Follows — prototype users follow each other, and the admin follows a few
  // accounts so the "Latest news" section has content.
  const follows: Array<{ followerId: string; followingId: string }> = [
    { followerId: 'user-dara', followingId: 'user-chayy' },
    { followerId: 'user-chayy', followingId: 'user-sophea' },
    { followerId: 'user-sophea', followingId: 'user-dara' },
    { followerId: 'user-ashxioo', followingId: 'user-vichea' },
    { followerId: 'user-vichea', followingId: 'user-ashxioo' },
  ];
  if (adminId) {
    follows.push(
      { followerId: adminId, followingId: 'user-dara' },
      { followerId: adminId, followingId: 'user-chayy' },
      { followerId: adminId, followingId: 'user-sophea' },
      { followerId: 'user-dara', followingId: adminId },
      { followerId: 'user-chayy', followingId: adminId },
    );
  }
  for (const item of follows) {
    const inserted = await db
      .insert(follow)
      .values({ ...item })
      .onConflictDoNothing()
      .returning({ followerId: follow.followerId });

    if (inserted.length > 0) {
      await db
        .update(user)
        .set({ followingCount: sql`${user.followingCount} + 1` })
        .where(eq(user.id, item.followerId));
      await db
        .update(user)
        .set({ followersCount: sql`${user.followersCount} + 1` })
        .where(eq(user.id, item.followingId));
    }
  }

  // Reconcile admin's cached counters with the follow table so re-seeding
  // repairs any previously seeded rows that skipped counter updates.
  if (adminId) {
    const [followingRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(follow)
      .where(eq(follow.followerId, adminId));
    const [followersRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(follow)
      .where(eq(follow.followingId, adminId));

    await db
      .update(user)
      .set({
        followingCount: followingRow?.count ?? 0,
        followersCount: followersRow?.count ?? 0,
      })
      .where(eq(user.id, adminId));
  }

  // 5. Notifications
  const notifications: Array<{
    id: string;
    recipientUserId: string;
    actorUserId: string;
    kind: string;
    postId?: string;
    excerpt?: string;
  }> = [
    { id: 'notif-1', recipientUserId: 'user-dara', actorUserId: 'user-chayy', kind: 'like', postId: 'post-2' },
    { id: 'notif-2', recipientUserId: 'user-sophea', actorUserId: 'user-dara', kind: 'comment', postId: 'post-3', excerpt: 'The river breeze makes this walk even better at sunset.' },
    { id: 'notif-3', recipientUserId: 'user-chayy', actorUserId: 'user-dara', kind: 'like', postId: 'post-1' },
    { id: 'notif-4', recipientUserId: 'user-ashxioo', actorUserId: 'user-vichea', kind: 'follow' },
  ];
  if (adminId) {
    notifications.push(
      { id: 'notif-admin-1', recipientUserId: adminId, actorUserId: 'user-dara', kind: 'follow' },
      { id: 'notif-admin-2', recipientUserId: adminId, actorUserId: 'user-chayy', kind: 'follow' },
    );
  }
  for (const item of notifications) {
    await db
      .insert(notification)
      .values({
        id: item.id,
        recipientUserId: item.recipientUserId,
        actorUserId: item.actorUserId,
        kind: item.kind,
        postId: item.postId ?? null,
        excerpt: item.excerpt ?? null,
        read: false,
      })
      .onConflictDoNothing();
  }

  console.log(
    `[seed-posts] seeded ${posts.length} posts, ${comments.length} comments, ${likes.length} likes, ${follows.length} follows, ${notifications.length} notifications`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('[seed-posts] error:', error);
    process.exit(1);
  });

import { eq } from 'drizzle-orm';
import { db } from '../src/database.ts';
import { user } from '../src/db/schema.ts';

export const SEED_USERS = [
  {
    id: 'user-dara',
    handle: 'dara',
    name: 'Dara',
    email: 'dara@tvna.test',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371413/wey8blcdq5bsni9y5rkj.webp',
    bio: 'Thrift hunter | Vintage lover',
    location: 'Phnom Penh, Cambodia',
    followersCount: 256,
    followingCount: 180,
  },
  {
    id: 'user-chayy',
    handle: 'chayy',
    name: 'Chayy',
    email: 'chayy@tvna.test',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371402/idk9v1n9ksgkgzpwi2vt.webp',
    bio: 'Community helper | Love exploring PP',
    location: 'Phnom Penh, Cambodia',
    followersCount: 128,
    followingCount: 95,
  },
  {
    id: 'user-sophea',
    handle: 'sophea',
    name: 'Sophea',
    email: 'sophea@tvna.test',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371420/i8kzpe57cfcn2d4hefms.webp',
    bio: 'Nightlife explorer | Cocktail enthusiast',
    location: 'Phnom Penh, Cambodia',
    followersCount: 342,
    followingCount: 210,
  },
  {
    id: 'user-ashxioo',
    handle: 'ashxioo',
    name: 'Ashxioo',
    email: 'ashxioo@tvna.test',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371419/rvckhthkaiuvbbqsu0fj.webp',
    bio: 'Bookworm | Matcha addict | Performative boss',
    location: 'Phnom Penh, Cambodia',
    followersCount: 89,
    followingCount: 120,
  },
  {
    id: 'user-vichea',
    handle: 'vichea',
    name: 'Vichea',
    email: 'vichea@tvna.test',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371425/uucdm3f2rcmwonp0p4oq.webp',
    bio: 'Evening walks | Sunset chaser',
    location: 'Phnom Penh, Cambodia',
    followersCount: 64,
    followingCount: 102,
  },
];

export async function seedUsers(): Promise<void> {
  for (const item of SEED_USERS) {
    const existing = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, item.email))
      .limit(1);

    if (existing[0]?.id) {
      await db
        .update(user)
        .set({
          handle: item.handle,
          name: item.name,
          image: item.image,
          bio: item.bio,
          location: item.location,
          followersCount: item.followersCount,
          followingCount: item.followingCount,
        })
        .where(eq(user.id, existing[0].id));
    } else {
      await db.insert(user).values({
        id: item.id,
        handle: item.handle,
        name: item.name,
        email: item.email,
        emailVerified: true,
        image: item.image,
        bio: item.bio,
        location: item.location,
        followersCount: item.followersCount,
        followingCount: item.followingCount,
        role: 'user',
      });
    }
  }
}

if (import.meta.url.endsWith(process.argv[1] ?? '')) {
  seedUsers()
    .then(() => {
      console.log('Successfully seeded prototype users.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed users:', err);
      process.exit(1);
    });
}

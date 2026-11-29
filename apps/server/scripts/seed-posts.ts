import { eq } from 'drizzle-orm';
import { db } from '../src/database.ts';
import { post } from '../src/db/schema.ts';

export const SEED_POSTS = [
  {
    id: 'feed-1',
    userId: 'user-chayy',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371401/mlyjpjlbxmpni0ocrntj.webp',
    photos: ['https://res.cloudinary.com/daqze8ogx/image/upload/v1795371401/mlyjpjlbxmpni0ocrntj.webp'],
    title: '1000 bags of smile',
    description: 'Tv cadt help ke klas tv kom dek teas ot pyouch pek all nop — come volunteer this weekend with our community!',
    location: 'CADT, Chroy Changvar',
    locationUrl: null,
    tags: ['#Community', '#Volunteer', '#PhnomPenh'],
    likesCount: 210,
    commentsCount: 18,
    viewsCount: 2400,
    sharesCount: 0,
  },
  {
    id: 'feed-2',
    userId: 'user-dara',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371413/wey8blcdq5bsni9y5rkj.webp',
    photos: ['https://res.cloudinary.com/daqze8ogx/image/upload/v1795371413/wey8blcdq5bsni9y5rkj.webp'],
    title: 'klengofvitage - Russian Market Thrift',
    description: 'Come and thrift for some clothes on the weekend — a lot of heat in the racks!',
    location: 'Russian Market (TTP)',
    locationUrl: null,
    tags: ['#Vintage', '#Thrift', '#TTP'],
    likesCount: 154,
    commentsCount: 9,
    viewsCount: 1180,
    sharesCount: 0,
  },
  {
    id: 'feed-3',
    userId: 'user-sophea',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371412/rdi1xe1ldmpmrcrhqgg1.webp',
    photos: ['https://res.cloudinary.com/daqze8ogx/image/upload/v1795371412/rdi1xe1ldmpmrcrhqgg1.webp'],
    title: 'WalkStreet Riverside',
    description: 'Tv walk street pherk cocktail jis tuk pel weekend — riverside night vibes hit different.',
    location: 'Sisowath Quay',
    locationUrl: null,
    tags: ['#Riverside', '#Cocktails', '#Weekend'],
    likesCount: 98,
    commentsCount: 6,
    viewsCount: 860,
    sharesCount: 0,
  },
  {
    id: 'feed-4',
    userId: 'user-ashxioo',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371423/vntoncedkjvhc511pjtg.webp',
    photos: ['https://res.cloudinary.com/daqze8ogx/image/upload/v1795371423/vntoncedkjvhc511pjtg.webp'],
    title: 'Tatsuya Bookstore Cafe Matcha',
    description: 'Pherk matcha open your macbook listen to CAS on wired earphones and read books — performative boss vibes.',
    location: 'BKK1, Street 240',
    locationUrl: null,
    tags: ['#Matcha', '#CoffeeShop', '#StudySpot'],
    likesCount: 132,
    commentsCount: 11,
    viewsCount: 1530,
    sharesCount: 0,
  },
  {
    id: 'feed-5',
    userId: 'user-vichea',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371419/dfshmzkr813k1ylmwuar.webp',
    photos: ['https://res.cloudinary.com/daqze8ogx/image/upload/v1795371419/dfshmzkr813k1ylmwuar.webp'],
    title: 'Koh Norea Evening Walk',
    description: 'Evening stroll after assignments and exams — watching the sun dip behind the bridge with zero stress.',
    location: 'Koh Norea Promenade',
    locationUrl: null,
    tags: ['#KohNorea', '#EveningWalk', '#Sunset'],
    likesCount: 184,
    commentsCount: 15,
    viewsCount: 1920,
    sharesCount: 0,
  },
  {
    id: 'feed-6',
    userId: 'user-dara',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371412/v1s5lmz8pbzd1dl7ll3m.webp',
    photos: ['https://res.cloudinary.com/daqze8ogx/image/upload/v1795371412/v1s5lmz8pbzd1dl7ll3m.webp'],
    title: 'Kaixin Hotpot with the Squad',
    description: 'Hotpot zin at Fun Mall. Double-broth setup and endless dipping sauces before a movie night.',
    location: 'Fun Mall, Toul Kork',
    locationUrl: null,
    tags: ['#Hotpot', '#Dinner', '#FunMall'],
    likesCount: 230,
    commentsCount: 24,
    viewsCount: 2400,
    sharesCount: 0,
  },
  {
    id: 'feed-7',
    userId: 'user-chayy',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371403/yshym1x7gt5n7zvuan7i.webp',
    photos: ['https://res.cloudinary.com/daqze8ogx/image/upload/v1795371403/yshym1x7gt5n7zvuan7i.webp'],
    title: 'Coconut Park Cycling Sunday',
    description: 'Breezy bike track and morning cold brew by the river. Great place to recharge before Monday.',
    location: 'Coconut Park, Koh Pich',
    locationUrl: null,
    tags: ['#Park', '#Cycling', '#KohPich'],
    likesCount: 175,
    commentsCount: 12,
    viewsCount: 1680,
    sharesCount: 0,
  },
  {
    id: 'feed-8',
    userId: 'user-sophea',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371420/i8kzpe57cfcn2d4hefms.webp',
    photos: ['https://res.cloudinary.com/daqze8ogx/image/upload/v1795371420/i8kzpe57cfcn2d4hefms.webp'],
    title: 'Playroom Toul Kork High Score',
    description: 'Rhythm arcade machines and Mario Kart with friends. AC is icy cold on hot afternoons.',
    location: 'Playroom, Toul Kork',
    locationUrl: null,
    tags: ['#Arcade', '#Gaming', '#ToulKork'],
    likesCount: 142,
    commentsCount: 8,
    viewsCount: 1350,
    sharesCount: 0,
  },
];

export async function seedPosts(): Promise<void> {
  for (const item of SEED_POSTS) {
    const existing = await db
      .select({ id: post.id })
      .from(post)
      .where(eq(post.id, item.id))
      .limit(1);

    if (existing[0]?.id) {
      await db
        .update(post)
        .set({
          userId: item.userId,
          image: item.image,
          photos: item.photos,
          title: item.title,
          description: item.description,
          location: item.location,
          locationUrl: item.locationUrl,
          tags: item.tags,
          likesCount: item.likesCount,
          commentsCount: item.commentsCount,
          viewsCount: item.viewsCount,
          sharesCount: item.sharesCount,
        })
        .where(eq(post.id, existing[0].id));
    } else {
      await db.insert(post).values({
        id: item.id,
        userId: item.userId,
        image: item.image,
        photos: item.photos,
        title: item.title,
        description: item.description,
        location: item.location,
        locationUrl: item.locationUrl,
        tags: item.tags,
        likesCount: item.likesCount,
        commentsCount: item.commentsCount,
        viewsCount: item.viewsCount,
        sharesCount: item.sharesCount,
      });
    }
  }
}

if (import.meta.url.endsWith(process.argv[1] ?? '')) {
  seedPosts()
    .then(() => {
      console.log('Successfully seeded prototype posts.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed posts:', err);
      process.exit(1);
    });
}

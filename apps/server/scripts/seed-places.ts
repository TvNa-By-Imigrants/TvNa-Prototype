import { eq } from 'drizzle-orm';
import { db } from '../src/database.ts';
import { clip, place } from '../src/db/schema.ts';

// shortcut: transformed crops of the seed image stand in for real galleries until actual photos are uploaded
function photoGallery(image: string): string[] {
  const marker = '/image/upload/';
  const index = image.indexOf(marker);
  if (index === -1) return [image];

  const base = image.slice(0, index + marker.length);
  const asset = image.slice(index + marker.length);
  return [
    image,
    `${base}c_fill,w_1200,h_800/${asset}`,
    `${base}c_fill,w_800,h_1000/${asset}`,
  ];
}

const initialPlaces = [
  {
    id: 'tsutaya-bkk1',
    name: 'Tatsuya Bookstore Cafe',
    nameKm: 'ហាងសៀវភៅ និងកាហ្វេ តាតស៊ូយ៉ា',
    area: 'BKK1',
    province: 'Phnom Penh',
    category: 'Bookstore Cafe',
    categoryId: 'cafe',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371423/vntoncedkjvhc511pjtg.webp',
    rating: 4.8,
    reviewsCount: 342,
    priceLevel: '$$',
    hours: '8:00 AM - 9:00 PM',
    isPartnered: true,
    is24Hours: false,
    address: 'Street 240, BKK1, Phnom Penh',
    description: 'Pherk matcha, open your MacBook, listen to music on wired earphones and read books. Cozy atmosphere for work and studying.',
    lat: 11.5564,
    lng: 104.9282,
    tags: ['books', 'coffee', 'matcha', 'bkk1', 'partner'],
  },
  {
    id: 'kaixin-hotpot',
    name: 'Kaixin Hotpot',
    nameKm: 'ខាយស៊ីន ស៊ុបក្ដៅ',
    area: 'Toul Kork',
    province: 'Phnom Penh',
    category: 'Restaurant',
    categoryId: 'eat',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371412/v1s5lmz8pbzd1dl7ll3m.webp',
    rating: 4.7,
    reviewsCount: 520,
    priceLevel: '$$',
    hours: '11:00 AM - 10:00 PM',
    isPartnered: true,
    is24Hours: false,
    address: 'Funmall, Toul Kork, Phnom Penh',
    description: 'Hotpot zin, must try. Very popular with fresh soup base, quality meat, and dipping bar right in Fun Mall.',
    lat: 11.56,
    lng: 104.91,
    tags: ['hotpot', 'soup', 'toul kork', 'partner', 'dinner'],
  },
  {
    id: 'coconut-park-cafe',
    name: 'Coconut Park Cafe',
    nameKm: 'កាហ្វេ សួនដូង កោះពេជ្រ',
    area: 'Chamkar Mon',
    province: 'Phnom Penh',
    category: 'Park & Cafe',
    categoryId: 'visit',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371403/yshym1x7gt5n7zvuan7i.webp',
    rating: 4.8,
    reviewsCount: 460,
    priceLevel: '$',
    hours: '5:00 AM - 9:00 PM',
    isPartnered: true,
    is24Hours: false,
    address: 'Coconut Park, Koh Pich, Chamkar Mon, Phnom Penh',
    description: 'Outdoor park cafe with shaded trees, roller rink, bike tracks, and relaxing weekend breeze by the water.',
    lat: 11.553,
    lng: 104.92,
    tags: ['park', 'cafe', 'koh pich', 'partner', 'outdoor'],
  },
  {
    id: 'funnifun-arcade',
    name: 'Funnifun Arcade',
    nameKm: 'ហ្វាន់នីហ្វាន់ កម្សាន្ត',
    area: 'BKK1',
    province: 'Phnom Penh',
    category: 'Arcade & Games',
    categoryId: 'visit',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371410/urxupkkd3dtlbixytj3u.webp',
    rating: 4.6,
    reviewsCount: 290,
    priceLevel: '$$',
    hours: '10:00 AM - 11:00 PM',
    isPartnered: true,
    is24Hours: false,
    address: 'St 282, BKK1, Phnom Penh',
    description: 'Gaming arcade with high-win claw machines, plush toys, and fun date activities with friends.',
    lat: 11.558,
    lng: 104.929,
    tags: ['arcade', 'games', 'claw machine', 'bkk1', 'partner'],
  },
  {
    id: 'kohnorea-riverside',
    name: 'Koh Norea Waterfront Walk',
    nameKm: 'ផ្លូវមាត់ទឹកកោះនរា',
    area: 'Chamkar Mon',
    province: 'Phnom Penh',
    category: 'Park & Promenade',
    categoryId: 'visit',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371419/dfshmzkr813k1ylmwuar.webp',
    rating: 4.8,
    reviewsCount: 1120,
    priceLevel: '$',
    hours: '5:00 AM - 10:00 PM',
    isPartnered: false,
    is24Hours: false,
    address: 'Koh Norea Satellite City, Phnom Penh',
    description: 'Night and evening walks after school or work. Beautiful sunset views of the Mekong and cable suspension bridge.',
    lat: 11.545,
    lng: 104.945,
    tags: ['riverside', 'walk', 'sunset', 'koh norea', 'bridge'],
  },
  {
    id: 'sisowath-riverside',
    name: 'Sisowath Quay Riverside',
    nameKm: 'តំបន់មាត់ទន្លេស៊ីសុវត្ថិ',
    area: 'Doun Penh',
    province: 'Phnom Penh',
    category: 'Park & Promenade',
    categoryId: 'visit',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371425/uucdm3f2rcmwonp0p4oq.webp',
    rating: 4.9,
    reviewsCount: 2450,
    priceLevel: '$',
    hours: '24 Hours',
    isPartnered: false,
    is24Hours: true,
    address: 'Sisowath Quay, Doun Penh, Phnom Penh',
    description: 'Walk, people-watch, cheap street snacks. Free entertainment with breezy river views where Tonle Sap meets the Mekong.',
    lat: 11.553,
    lng: 104.927,
    tags: ['riverside', 'street food', 'doun penh', '24hours'],
  },
  {
    id: 'national-museum',
    name: 'National Museum of Cambodia',
    nameKm: 'សារមន្ទីរជាតិកម្ពុជា',
    area: 'Doun Penh',
    province: 'Phnom Penh',
    category: 'Museum',
    categoryId: 'visit',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371419/rvckhthkaiuvbbqsu0fj.webp',
    rating: 4.8,
    reviewsCount: 1890,
    priceLevel: '$$',
    hours: '8:00 AM - 5:00 PM',
    isPartnered: false,
    is24Hours: false,
    address: 'Preah Ang Eng St (13), Phnom Penh',
    description: "Terracotta museum building holding the world's finest collection of pre-Angkorian and Angkorian stone carvings and bronzes.",
    lat: 11.566,
    lng: 104.929,
    tags: ['museum', 'culture', 'heritage', 'doun penh'],
  },
  {
    id: 'playroom-arcade',
    name: 'Playroom Arcade & VR',
    nameKm: 'ផ្លេយរ៉ូម កម្សាន្ត',
    area: 'Toul Kork',
    province: 'Phnom Penh',
    category: 'Arcade & Games',
    categoryId: 'visit',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371420/i8kzpe57cfcn2d4hefms.webp',
    rating: 4.7,
    reviewsCount: 380,
    priceLevel: '$$',
    hours: '11:00 AM - 10:00 PM',
    isPartnered: false,
    is24Hours: false,
    address: 'St 315, Toul Kork, Phnom Penh',
    description: 'Multiplayer gaming lounge, rhythm arcade machines, racing simulators, and gaming stations with great air conditioning.',
    lat: 11.572,
    lng: 104.901,
    tags: ['arcade', 'gaming', 'toul kork', 'vr'],
  },
  {
    id: 'fun-mall-tk',
    name: 'Fun Mall Toul Kork',
    nameKm: 'ហ្វាន់ ម៉ល ទួលគោក',
    area: 'Toul Kork',
    province: 'Phnom Penh',
    category: 'Shopping & Dining',
    categoryId: 'visit',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371408/p5ix043palguyyqbiw8c.webp',
    rating: 4.6,
    reviewsCount: 740,
    priceLevel: '$$',
    hours: '9:00 AM - 10:00 PM',
    isPartnered: false,
    is24Hours: false,
    address: 'Street 315, Toul Kork, Phnom Penh',
    description: 'Open-concept community mall with popular food chains, milk tea, outdoor dining gardens, and convenient parking.',
    lat: 11.57,
    lng: 104.905,
    tags: ['mall', 'toul kork', 'dining', 'hangout'],
  },
  {
    id: 'sovanna-bbq',
    name: 'Sovanna BBQ (Saj Ko Ang)',
    nameKm: 'សុវណ្ណា សាច់គោអាំង',
    area: 'Chamkar Mon',
    province: 'Phnom Penh',
    category: 'Street BBQ',
    categoryId: 'eat',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371422/e4q0nwcmjsxrvntfminf.webp',
    rating: 4.6,
    reviewsCount: 940,
    priceLevel: '$$',
    hours: '4:00 PM - 11:00 PM',
    isPartnered: false,
    is24Hours: false,
    address: 'St 21, Chamkar Mon, Phnom Penh',
    description: 'Smoky charcoal grilled beef skewers, prahok dipping sauce, grilled squid, and lively outdoor night gathering spot.',
    lat: 11.549,
    lng: 104.928,
    tags: ['bbq', 'beef', 'beer', 'nightfood'],
  },
  {
    id: 'little-ceaser-pizza',
    name: 'Little Caesars Pizza',
    nameKm: 'លីថល ស៊ីសា ភីហ្សា',
    area: 'Toul Kork',
    province: 'Phnom Penh',
    category: 'Fast Food',
    categoryId: 'eat',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371414/pjechc54ho6evsck101u.webp',
    rating: 4.5,
    reviewsCount: 410,
    priceLevel: '$',
    hours: '10:00 AM - 11:00 PM',
    isPartnered: false,
    is24Hours: false,
    address: 'St 289, Toul Kork, Phnom Penh',
    description: 'Hot-N-Ready pepperoni pizza and crazy bread. The default quick bite and celebration spot after exams.',
    lat: 11.568,
    lng: 104.902,
    tags: ['pizza', 'fast food', 'toul kork'],
  },
  {
    id: 'mi-mtes-spicy',
    name: 'Mi Mtes Spicy Noodle Bowl',
    nameKm: 'មីម្ទេស ហិរពិសេស',
    area: 'Toul Kork',
    province: 'Phnom Penh',
    category: 'Noodle Shop',
    categoryId: 'eat',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371416/ftxhmaknqnyqjgciby4c.webp',
    rating: 4.6,
    reviewsCount: 310,
    priceLevel: '$',
    hours: '9:00 AM - 9:00 PM',
    isPartnered: false,
    is24Hours: false,
    address: 'St 598, Toul Kork, Phnom Penh',
    description: 'Fiery customizable spice-level noodles topped with minced pork, boiled egg, meatballs, and crunchy fried wontons.',
    lat: 11.575,
    lng: 104.898,
    tags: ['noodles', 'spicy', 'toul kork', 'lunch'],
  },
  {
    id: 'mi-teanh-beef',
    name: 'Mi Teanh Hand-Pulled Noodles',
    nameKm: 'មីទាញ សាច់គោប្រពៃណី',
    area: 'BKK1',
    province: 'Phnom Penh',
    category: 'Noodle Shop',
    categoryId: 'eat',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371417/y5bcgur6xt3uc8hvvzno.webp',
    rating: 4.7,
    reviewsCount: 480,
    priceLevel: '$$',
    hours: '10:00 AM - 9:00 PM',
    isPartnered: false,
    is24Hours: false,
    address: 'St 310, BKK1, Phnom Penh',
    description: 'Freshly pulled noodles made to order with clear aromatic beef broth, braised beef brisket, and fresh chili oil.',
    lat: 11.551,
    lng: 104.925,
    tags: ['noodles', 'hand pulled', 'beef', 'bkk1'],
  },
  {
    id: 'brown-coffee-bkk1',
    name: 'Brown Coffee BKK1',
    nameKm: 'ប្រោន កាហ្វេ បឹងកេងកង១',
    area: 'BKK1',
    province: 'Phnom Penh',
    category: 'Cafe',
    categoryId: 'cafe',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371423/vntoncedkjvhc511pjtg.webp',
    rating: 4.8,
    reviewsCount: 1540,
    priceLevel: '$$',
    hours: '6:30 AM - 9:00 PM',
    isPartnered: false,
    is24Hours: false,
    address: 'St 57, BKK1, Phnom Penh',
    description: 'The default Phnom Penh meetup spot. Fast Wi-Fi, cold AC, Iced Brown Coffee with sweet condensed milk, and fresh pastries.',
    lat: 11.554,
    lng: 104.924,
    tags: ['coffee', 'iced latte', 'bkk1', 'wifi'],
  },
  {
    id: 'plantation-urban-resort',
    name: 'The Plantation Urban Resort & Spa',
    nameKm: 'ដឺ ផ្លេនថេសិន រីសត',
    area: 'Doun Penh',
    province: 'Phnom Penh',
    category: 'Boutique Resort',
    categoryId: 'stay',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371425/uucdm3f2rcmwonp0p4oq.webp',
    rating: 4.7,
    reviewsCount: 880,
    priceLevel: '$$$',
    hours: '24 Hours',
    isPartnered: true,
    is24Hours: true,
    address: 'Street 184, Doun Penh, Phnom Penh',
    description: 'Tropical oasis in the heart of Phnom Penh behind the Royal Palace. Lush swimming pool surrounded by red cabanas.',
    lat: 11.564,
    lng: 104.93,
    tags: ['resort', 'hotel', 'pool', 'spa', 'partner'],
  },
  {
    id: 'rosewood-phnom-penh',
    name: 'Rosewood Phnom Penh',
    nameKm: 'រ៉ូសវូដ ភ្នំពេញ',
    area: 'Doun Penh',
    province: 'Phnom Penh',
    category: 'Luxury Hotel',
    categoryId: 'stay',
    image: 'https://res.cloudinary.com/daqze8ogx/image/upload/v1795371425/uucdm3f2rcmwonp0p4oq.webp',
    rating: 4.9,
    reviewsCount: 1620,
    priceLevel: '$$$$',
    hours: '24 Hours',
    isPartnered: false,
    is24Hours: true,
    address: 'Vattanac Capital Tower, Monivong Blvd, Phnom Penh',
    description: 'Ultra-luxury hotel perched on the top 14 floors of Vattanac Capital Tower with panoramic Phnom Penh skyline views.',
    lat: 11.572,
    lng: 104.92,
    tags: ['luxury', 'hotel', 'skyline', 'vattanac'],
  },
];

type SeedPlace = (typeof initialPlaces)[number];

// Fake local-test clip so `mentions` and `clip` have data; menu_items and area_description stay null on purpose.
const SEED_CLIP_ID = 'PP-seed-demo-1';
const SEED_CLIP_PLACE_IDS = new Set(['tsutaya-bkk1', 'kaixin-hotpot']);

function toMentions(item: SeedPlace) {
  return SEED_CLIP_PLACE_IDS.has(item.id)
    ? [{ clip_id: SEED_CLIP_ID, speaker_opinion: null }]
    : [];
}

function toColumns(item: SeedPlace) {
  const mentions = toMentions(item);
  return {
    mentions,
    popularity: mentions.length,
    googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name} ${item.address}`)}`,
    publishedAt: new Date(),
    name: item.name,
    nameKm: item.nameKm,
    area: item.area,
    province: item.province,
    category: [item.category],
    categoryId: item.categoryId,
    photos: photoGallery(item.image).map((url) => ({ url, source: null, credit: null })),
    rating: item.rating,
    reviewsCount: item.reviewsCount,
    priceRange: item.priceLevel ? [item.priceLevel] : null,
    openingHours: item.hours ? [item.hours] : null,
    isPartnered: item.isPartnered,
    is24Hours: item.is24Hours,
    address: item.address,
    description: item.description,
    lat: item.lat,
    lng: item.lng,
    tags: item.tags,
  };
}

async function main(): Promise<void> {
  console.log(`[seed-places] seeding ${initialPlaces.length} places into database...`);

  await db
    .insert(clip)
    .values({ clipId: SEED_CLIP_ID, creator: 'seed_demo', videoUrl: null, coverUrl: null })
    .onConflictDoNothing();

  for (const item of initialPlaces) {
    const existing = await db
      .select({ id: place.id })
      .from(place)
      .where(eq(place.id, item.id))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(place).values({ id: item.id, ...toColumns(item) });
      console.log(`  + inserted: ${item.id} (${item.name})`);
    } else {
      await db
        .update(place)
        .set({ ...toColumns(item), updatedAt: new Date() })
        .where(eq(place.id, item.id));
      console.log(`  ~ updated: ${item.id} (${item.name})`);
    }
  }

  console.log('[seed-places] complete.');
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('[seed-places] error:', error);
    process.exit(1);
  });

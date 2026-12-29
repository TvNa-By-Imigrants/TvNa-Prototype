import { z } from 'zod';
import { err, ok, type Result } from '../shared/result.ts';
import { pinFromGoogleMapsUrl } from './google-maps.ts';

// Pure mapping from the research database (schema `tvna`, built by TvNa-Web) to website rows.

export type ResearchAreaRow = { district: string; district_km: string | null };

export type ResearchClipRow = {
  clip_id: string;
  source_creator: string | null;
  source_url: string | null;
  source_cover_url: string | null;
};

export type ResearchPlaceRow = {
  place_id: string;
  place_name: string | null;
  area: string | null;
  google_maps_url: string | null;
  popularity: number;
  category: string[];
  price_range: string[];
  area_description: string[];
  opening_hours: string[];
  menu_items: string[];
  // jsonb, so the research database does not guarantee their shape.
  photos: unknown;
  mentions: unknown;
  published_at: string;
};

export type ResearchData = {
  areas: ResearchAreaRow[];
  clips: ResearchClipRow[];
  places: ResearchPlaceRow[];
};

export type AreaSeedRow = { district: string; districtKm: string | null };

export type ClipSeedRow = {
  clipId: string;
  creator: string | null;
  videoUrl: string | null;
  coverUrl: string | null;
};

export type PlaceSeedRow = {
  id: string;
  name: string;
  area: string;
  category: string[];
  categoryId: string;
  photos: { url: string; source: string | null; credit: string | null }[];
  priceRange: string[];
  openingHours: string[];
  googleMapsUrl: string | null;
  lat: number | null;
  lng: number | null;
  popularity: number;
  areaDescription: string[];
  menuItems: string[];
  mentions: { clip_id: string; speaker_opinion: string | null }[];
  publishedAt: string;
};

export type SkippedPlace = { id: string; name: string | null; reason: string };
export type MissingClip = { clipId: string; placeId: string; placeName: string };

export type ResearchSeed = {
  areas: AreaSeedRow[];
  clips: ClipSeedRow[];
  places: PlaceSeedRow[];
  skippedPlaces: SkippedPlace[];
  missingClips: MissingClip[];
};

// Same rule as TvNa-Web/tvna/publish_prod.py.
const CATEGORY_IDS = new Map([
  ['cafe', 'cafe'],
  ['restaurant', 'eat'],
  ['bar', 'eat'],
  ['street_food', 'eat'],
  ['hotel', 'stay'],
]);

export function toCategoryId(categories: string[]): string {
  return CATEGORY_IDS.get(categories[0] ?? '') ?? 'visit';
}

function textOrNull(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

const optionalText = z
  .string()
  .nullish()
  .transform((value) => textOrNull(value));

const photosSchema = z.array(
  z.object({ url: z.string().trim().min(1), source: optionalText, credit: optionalText }),
);

const mentionsSchema = z.array(
  z.object({ clip_id: z.string().min(1), speaker_opinion: optionalText }),
);

function toPlace(row: ResearchPlaceRow): Result<PlaceSeedRow, string> {
  const name = textOrNull(row.place_name);
  if (!name) return err('no name');
  const area = textOrNull(row.area);
  if (!area) return err('no area');
  const photos = photosSchema.safeParse(row.photos);
  if (!photos.success) return err('malformed photos');
  const mentions = mentionsSchema.safeParse(row.mentions);
  if (!mentions.success) return err('malformed mentions');

  const googleMapsUrl = textOrNull(row.google_maps_url);
  const pin = pinFromGoogleMapsUrl(googleMapsUrl);

  return ok({
    id: row.place_id,
    name,
    area,
    category: row.category,
    categoryId: toCategoryId(row.category),
    photos: photos.data,
    priceRange: row.price_range,
    openingHours: row.opening_hours,
    googleMapsUrl,
    lat: pin?.lat ?? null,
    lng: pin?.lng ?? null,
    popularity: row.popularity,
    areaDescription: row.area_description,
    menuItems: row.menu_items,
    mentions: mentions.data,
    publishedAt: row.published_at,
  });
}

/**
 * Decides what the research seed writes: every area, each complete, well-formed place,
 * and only the clips those places mention. What it leaves out is listed, not dropped silently.
 */
export function planResearchSeed(data: ResearchData): ResearchSeed {
  const places: PlaceSeedRow[] = [];
  const skippedPlaces: SkippedPlace[] = [];

  for (const row of data.places) {
    const place = toPlace(row);
    if (place.ok) {
      places.push(place.value);
    } else {
      skippedPlaces.push({
        id: row.place_id,
        name: textOrNull(row.place_name),
        reason: place.error,
      });
    }
  }

  const knownClips = new Set(data.clips.map((clip) => clip.clip_id));
  const mentionedClips = new Set<string>();
  const missingClips: MissingClip[] = [];
  for (const place of places) {
    for (const { clip_id: clipId } of place.mentions) {
      mentionedClips.add(clipId);
      if (!knownClips.has(clipId)) {
        missingClips.push({ clipId, placeId: place.id, placeName: place.name });
      }
    }
  }

  return {
    areas: data.areas.map((row) => ({
      district: row.district,
      districtKm: textOrNull(row.district_km),
    })),
    clips: data.clips
      .filter((row) => mentionedClips.has(row.clip_id))
      .map((row) => ({
        clipId: row.clip_id,
        creator: textOrNull(row.source_creator),
        videoUrl: textOrNull(row.source_url),
        coverUrl: textOrNull(row.source_cover_url),
      })),
    places,
    skippedPlaces,
    missingClips,
  };
}

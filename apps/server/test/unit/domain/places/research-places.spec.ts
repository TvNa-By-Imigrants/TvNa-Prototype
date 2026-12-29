import { describe, expect, it } from 'vitest';
import {
  planResearchSeed,
  toCategoryId,
  type ResearchClipRow,
  type ResearchPlaceRow,
} from '../../../../src/domain/places/research-places.ts';

function researchPlace(overrides: Partial<ResearchPlaceRow> = {}): ResearchPlaceRow {
  return {
    place_id: 'tvna_p_1',
    place_name: 'Noodle Shop',
    area: 'Daun Penh',
    google_maps_url: 'https://maps.test/1',
    popularity: 2,
    category: ['street_food', 'cafe'],
    price_range: ['$1-5'],
    area_description: ['near the market'],
    opening_hours: ['7 AM-9 PM'],
    menu_items: ['noodles'],
    photos: [{ url: 'https://img.test/1', source: 'Google Maps', credit: '@owner' }],
    mentions: [{ clip_id: 'PP-1', speaker_opinion: 'Tasty' }],
    published_at: '2026-12-05 13:27:15.422488+00',
    ...overrides,
  };
}

function researchClip(id: string): ResearchClipRow {
  return {
    clip_id: id,
    source_creator: '@maker',
    source_url: `https://video.test/${id}`,
    source_cover_url: '',
  };
}

describe('planResearchSeed', () => {
  it('maps a research place, keeping its id and every value', () => {
    const seed = planResearchSeed({
      areas: [{ district: 'Daun Penh', district_km: 'ដូនពេញ' }],
      clips: [researchClip('PP-1')],
      places: [researchPlace()],
    });

    expect(seed).toEqual({
      areas: [{ district: 'Daun Penh', districtKm: 'ដូនពេញ' }],
      clips: [
        { clipId: 'PP-1', creator: '@maker', videoUrl: 'https://video.test/PP-1', coverUrl: null },
      ],
      places: [
        {
          id: 'tvna_p_1',
          name: 'Noodle Shop',
          area: 'Daun Penh',
          category: ['street_food', 'cafe'],
          categoryId: 'eat',
          photos: [{ url: 'https://img.test/1', source: 'Google Maps', credit: '@owner' }],
          priceRange: ['$1-5'],
          openingHours: ['7 AM-9 PM'],
          googleMapsUrl: 'https://maps.test/1',
          popularity: 2,
          areaDescription: ['near the market'],
          menuItems: ['noodles'],
          mentions: [{ clip_id: 'PP-1', speaker_opinion: 'Tasty' }],
          publishedAt: '2026-12-05 13:27:15.422488+00',
        },
      ],
      skippedPlaces: [],
      missingClips: [],
    });
  });

  it('skips and reports places without an area or a name', () => {
    const seed = planResearchSeed({
      areas: [],
      clips: [],
      places: [
        researchPlace({ place_id: 'no-area', place_name: 'Selfie Booth', area: null }),
        researchPlace({ place_id: 'no-name', place_name: ' ' }),
      ],
    });

    expect(seed.places).toEqual([]);
    expect(seed.skippedPlaces).toEqual([
      { id: 'no-area', name: 'Selfie Booth', reason: 'no area' },
      { id: 'no-name', name: null, reason: 'no name' },
    ]);
  });

  it.each([
    ['photos', [null]],
    ['photos', {}],
    ['photos', null],
    ['photos', [{}]],
    ['photos', [{ url: 7 }]],
    ['photos', ['https://img.test/1']],
    ['mentions', [null]],
    ['mentions', 'PP-1'],
    ['mentions', [{ speaker_opinion: 'Tasty' }]],
  ])('skips and reports a place with malformed %s: %j', (column, value) => {
    const seed = planResearchSeed({
      areas: [],
      clips: [],
      places: [
        researchPlace({ place_id: 'broken', place_name: 'Broken', [column]: value }),
        researchPlace(),
      ],
    });

    expect(seed.places.map((place) => place.id)).toEqual(['tvna_p_1']);
    expect(seed.skippedPlaces).toEqual([
      { id: 'broken', name: 'Broken', reason: `malformed ${column}` },
    ]);
  });

  it('takes only clips mentioned by a seeded place', () => {
    const seed = planResearchSeed({
      areas: [],
      clips: [researchClip('PP-1'), researchClip('PP-2'), researchClip('PP-3')],
      places: [
        researchPlace(),
        researchPlace({ place_id: 'skipped', area: null, mentions: [{ clip_id: 'PP-2' }] }),
      ],
    });

    expect(seed.clips.map((clip) => clip.clipId)).toEqual(['PP-1']);
  });

  it('reports a mention whose clip does not exist and keeps the mention', () => {
    const seed = planResearchSeed({
      areas: [],
      clips: [],
      places: [researchPlace()],
    });

    expect(seed.missingClips).toEqual([
      { clipId: 'PP-1', placeId: 'tvna_p_1', placeName: 'Noodle Shop' },
    ]);
    expect(seed.places[0]?.mentions).toEqual([{ clip_id: 'PP-1', speaker_opinion: 'Tasty' }]);
  });
});

describe('toCategoryId', () => {
  it.each([
    [['cafe'], 'cafe'],
    [['restaurant'], 'eat'],
    [['bar'], 'eat'],
    [['street_food', 'cafe'], 'eat'],
    [['hotel'], 'stay'],
    [['entertainment', 'cafe'], 'visit'],
    [[], 'visit'],
  ])('maps %j to %s', (categories, expected) => {
    expect(toCategoryId(categories)).toBe(expected);
  });
});

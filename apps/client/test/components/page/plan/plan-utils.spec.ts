import { describe, expect, it } from 'vitest';

import { directionsUrl, stopsFromPlan } from '@/components/page/plan/plan-utils';
import type { PlanStopItem } from '@/lib/plan-context';
import type { Plan } from '@repo/contracts';

const locatedA: PlanStopItem = {
  placeId: 'a',
  name: 'A',
  area: 'Area A',
  image: 'https://example.com/a.webp',
  lat: 11.553,
  lng: 104.92,
};

const locatedB: PlanStopItem = {
  placeId: 'b',
  name: 'B',
  area: 'Area B',
  image: 'https://example.com/b.webp',
  lat: 11.5564,
  lng: 104.9282,
};

const unlocated: PlanStopItem = {
  placeId: 'c',
  name: 'C',
  area: 'Area C',
  image: 'https://example.com/c.webp',
};

describe('directionsUrl', () => {
  it('returns null when there are no stops', () => {
    expect(directionsUrl([])).toBeNull();
  });

  it('returns null when no stop has both coordinates', () => {
    expect(directionsUrl([unlocated])).toBeNull();
  });

  const locatedC: PlanStopItem = { ...locatedA, placeId: 'd', lat: 11.57, lng: 104.89 };
  const link = 'https://maps.app.goo.gl/AbC123';

  it('uses the only located stop as destination when it has no saved link', () => {
    expect(directionsUrl([unlocated, locatedA])).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=11.553%2C104.92&travelmode=driving',
    );
  });

  it('opens the saved link of the only located stop', () => {
    expect(directionsUrl([{ ...locatedA, googleMapsUrl: link }, unlocated])).toBe(link);
  });

  it('returns null when only a stop without coordinates has a link', () => {
    expect(directionsUrl([{ ...unlocated, googleMapsUrl: link }])).toBeNull();
  });

  it('goes from the first located stop to the last, without waypoints for two', () => {
    expect(directionsUrl([{ ...locatedA, googleMapsUrl: link }, locatedB])).toBe(
      'https://www.google.com/maps/dir/?api=1&origin=11.553%2C104.92&destination=11.5564%2C104.9282&travelmode=driving',
    );
  });

  it('puts the stops between as waypoints in plan order, omitting unlocated ones', () => {
    expect(directionsUrl([locatedB, unlocated, locatedC, locatedA])).toBe(
      'https://www.google.com/maps/dir/?api=1&origin=11.5564%2C104.9282&destination=11.553%2C104.92&waypoints=11.57%2C104.89&travelmode=driving',
    );
    expect(directionsUrl([locatedA, locatedB, locatedC, locatedA])).toContain(
      '&waypoints=11.5564%2C104.9282%7C11.57%2C104.89&',
    );
  });
});

describe('stopsFromPlan', () => {
  const plan: Plan = {
    id: 'plan-1',
    title: 'Weekend food tour',
    items: [
      {
        id: 'item-2',
        placeId: 'b',
        order: 1,
        placeName: 'B',
        nameKm: 'B-km',
        area: 'Area B',
        image: 'https://example.com/b.webp',
        lat: 11.5564,
        lng: 104.9282,
        googleMapsUrl: 'https://maps.app.goo.gl/AbC123',
        startTime: '10:00',
        endTime: null,
        notes: null,
        tags: ['eat'],
      },
      {
        id: 'item-1',
        placeId: 'a',
        order: 0,
        placeName: 'A',
        nameKm: null,
        area: 'Area A',
        image: 'https://example.com/a.webp',
        lat: null,
        lng: null,
        startTime: null,
        endTime: '11:00',
        notes: null,
        tags: [],
      },
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  it('sorts items by ascending order', () => {
    expect(stopsFromPlan(plan).map((stop) => stop.placeId)).toEqual([
      'a',
      'b',
    ]);
  });

  it('maps fields and normalizes null times to undefined', () => {
    const [first, second] = stopsFromPlan(plan);

    expect(first).toEqual({
      placeId: 'a',
      name: 'A',
      nameKm: null,
      area: 'Area A',
      image: 'https://example.com/a.webp',
      lat: null,
      lng: null,
      startTime: undefined,
      endTime: '11:00',
      tags: [],
    });
    expect(second).toEqual({
      placeId: 'b',
      name: 'B',
      nameKm: 'B-km',
      area: 'Area B',
      image: 'https://example.com/b.webp',
      lat: 11.5564,
      lng: 104.9282,
      googleMapsUrl: 'https://maps.app.goo.gl/AbC123',
      startTime: '10:00',
      endTime: undefined,
      tags: ['eat'],
    });
  });

  it('does not mutate the input plan items', () => {
    const itemsBefore = plan.items.map((item) => item.id);
    stopsFromPlan(plan);
    expect(plan.items.map((item) => item.id)).toEqual(itemsBefore);
  });
});

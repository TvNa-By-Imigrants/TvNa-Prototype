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

  it('uses the only located stop as destination without waypoints', () => {
    expect(directionsUrl([locatedA])).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=11.553%2C104.92&travelmode=driving',
    );
  });

  it('preserves destination/waypoint order and omits unlocated stops', () => {
    // The unlocated middle stop is dropped; locatedA is the destination and
    // locatedB is the only waypoint, with the comma URL-encoded.
    expect(directionsUrl([locatedA, unlocated, locatedB])).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=11.553%2C104.92&waypoints=11.5564%2C104.9282&travelmode=driving',
    );
  });

  it('keeps all located stops as waypoints in list order', () => {
    expect(directionsUrl([locatedA, locatedB])).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=11.553%2C104.92&waypoints=11.5564%2C104.9282&travelmode=driving',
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

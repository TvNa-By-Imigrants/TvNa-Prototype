import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { directionsUrl } from '@/components/page/plan/plan-utils';
import { PlanProvider, usePlan } from '@/lib/plan-context';
import type { Place } from '@repo/contracts';

const place: Place = {
  id: 'kamkai',
  name: 'KamKai Cafe',
  area: 'Tuol Kouk',
  province: 'Phnom Penh',
  category: 'Cafe',
  categoryId: 'cafe',
  image: '',
  photos: [],
  is24Hours: false,
  isPartnered: false,
  lat: 11.582177,
  lng: 104.88059,
  googleMapsUrl: 'https://maps.app.goo.gl/AbC123',
  tags: [],
};

describe('addStop', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the place coordinates, so the stop is part of the route', () => {
    const { result } = renderHook(() => usePlan(), { wrapper: PlanProvider });

    act(() => result.current.addStop(place));

    expect(result.current.stops[0]?.googleMapsUrl).toBe(place.googleMapsUrl);
    expect(directionsUrl([...result.current.stops, ...result.current.stops])).toContain(
      'destination=11.582177%2C104.88059',
    );
  });
});

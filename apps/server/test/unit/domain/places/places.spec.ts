import { describe, expect, it } from 'vitest';
import {
  calculatePagination,
  mapPlaceRow,
  validatePlacesQuery,
} from '../../../../src/domain/places/places.ts';

describe('domain places', () => {
  describe('validatePlacesQuery', () => {
    it('succeeds with valid query params', () => {
      const result = validatePlacesQuery({
        q: 'coffee',
        category_id: 'cafe',
        price_level: '$$',
        page: '1',
        limit: '15',
      });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toEqual({
          q: 'coffee',
          category_id: 'cafe',
          price_level: '$$',
          page: 1,
          limit: 15,
        });
      }
    });

    it('returns error when price level is invalid', () => {
      const result = validatePlacesQuery({
        price_level: 'invalid-price',
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('VALIDATION_ERROR');
        expect(result.error.statusCode).toBe(400);
      }
    });
  });

  describe('calculatePagination', () => {
    it('calculates total pages and offsets accurately', () => {
      expect(calculatePagination(45, 1, 20)).toEqual({
        totalPages: 3,
        validPage: 1,
        offset: 0,
      });
      expect(calculatePagination(45, 2, 20)).toEqual({
        totalPages: 3,
        validPage: 2,
        offset: 20,
      });
      expect(calculatePagination(0, 1, 20)).toEqual({
        totalPages: 0,
        validPage: 1,
        offset: 0,
      });
    });
  });

  describe('mapPlaceRow', () => {
    it('maps database rows to wire Place', () => {
      const result = mapPlaceRow({
        id: 'tsutaya',
        name: 'Tatsuya Bookstore Cafe',
        area: 'BKK1',
        category: ['cafe'],
        categoryId: 'cafe',
        photos: [
          { url: '/assets/tsutaya.webp', source: 'google', credit: null },
          { url: '/assets/tsutaya-interior.webp' },
        ],
        priceRange: ['$$'],
        openingHours: ['8:00 AM - 9:00 PM', 'Sat 9:00 AM - 5:00 PM'],
        rating: 4.8,
        reviewsCount: 100,
        isPartnered: true,
        tags: ['coffee'],
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.id).toBe('tsutaya');
        expect(result.value.categoryId).toBe('cafe');
        expect(result.value.priceLevel).toBe('$$');
        expect(result.value.isPartnered).toBe(true);
        expect(result.value.is24Hours).toBe(false);
        expect(result.value.category).toBe('Cafe');
        expect(result.value.image).toBe('/assets/tsutaya.webp');
        expect(result.value.hours).toBe('8:00 AM - 9:00 PM, Sat 9:00 AM - 5:00 PM');
        expect(result.value.photos).toEqual([
          '/assets/tsutaya.webp',
          '/assets/tsutaya-interior.webp',
        ]);
      }
    });

    it('handles pipeline rows: free-text price, no hours, empty category', () => {
      const result = mapPlaceRow({
        id: 'tvna_p_1',
        name: 'Noodle Shop',
        area: 'Daun Penh',
        category: [],
        categoryId: 'eat',
        photos: [{ url: 'https://img/1.webp' }],
        priceRange: ['$3-5 per bowl'],
        openingHours: null,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.category).toBe('Other');
        expect(result.value.priceLevel).toBeNull();
        expect(result.value.hours).toBeNull();
        expect(result.value.image).toBe('https://img/1.webp');
      }
    });

    it('turns a research category key into a label', () => {
      const result = mapPlaceRow({
        id: 'tvna_p_3',
        name: 'Noodle Stall',
        area: 'Daun Penh',
        category: ['street_food', 'cafe'],
        categoryId: 'eat',
        photos: [],
      });

      expect(result.ok && result.value.category).toBe('Street food');
    });

    it('does not crash on a place without photos', () => {
      const result = mapPlaceRow({
        id: 'tvna_p_2',
        name: 'No Photo',
        area: 'BKK1',
        category: ['cafe'],
        categoryId: 'cafe',
        photos: [],
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.image).toBe('');
        expect(result.value.photos).toEqual([]);
      }
    });
  });
});

import { describe, expect, it } from 'vitest';
import {
  calculatePagination,
  isValidTikTokVideoUrl,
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
        category: 'Cafe',
        categoryId: 'cafe',
        image: '/assets/tsutaya.webp',
        photos: ['/assets/tsutaya.webp', '/assets/tsutaya-interior.webp'],
        priceLevel: '$$',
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
        expect(result.value.photos).toEqual([
          '/assets/tsutaya.webp',
          '/assets/tsutaya-interior.webp',
        ]);
        expect(result.value.sourceVideos).toEqual([]);
      }
    });

    it('maps multiple sourceVideos including null creator and coverUrl', () => {
      const result = mapPlaceRow(
        {
          id: 'tsutaya',
          name: 'Tatsuya Bookstore Cafe',
          area: 'BKK1',
          category: 'Cafe',
          categoryId: 'cafe',
          image: '/assets/tsutaya.webp',
          photos: [],
        },
        [
          {
            id: 'sv-1',
            placeId: 'tsutaya',
            videoUrl: 'https://www.tiktok.com/@alice/video/111',
            creator: '@alice',
            coverUrl: 'https://cdn.example.com/111.jpg',
          },
          {
            id: 'sv-2',
            placeId: 'tsutaya',
            videoUrl: 'https://www.tiktok.com/@bob/video/222',
            creator: null,
            coverUrl: null,
          },
        ],
      );

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.sourceVideos).toEqual([
          {
            videoUrl: 'https://www.tiktok.com/@alice/video/111',
            creator: '@alice',
            coverUrl: 'https://cdn.example.com/111.jpg',
          },
          {
            videoUrl: 'https://www.tiktok.com/@bob/video/222',
            creator: null,
            coverUrl: null,
          },
        ]);
      }
    });
  });

  describe('isValidTikTokVideoUrl', () => {
    it('accepts valid https TikTok video links', () => {
      expect(
        isValidTikTokVideoUrl('https://www.tiktok.com/@smilephotos7/video/7651894070515731733'),
      ).toBe(true);
      expect(
        isValidTikTokVideoUrl('https://tiktok.com/@handle/video/123?is_from_webapp=1'),
      ).toBe(true);
      expect(
        isValidTikTokVideoUrl('https://m.tiktok.com/@handle/video/123/'),
      ).toBe(true);
    });

    it('rejects non-TikTok, non-https, spoofed-host, short, and photo links', () => {
      expect(isValidTikTokVideoUrl('https://www.youtube.com/watch?v=123')).toBe(false);
      expect(isValidTikTokVideoUrl('http://www.tiktok.com/@handle/video/123')).toBe(false);
      expect(isValidTikTokVideoUrl('https://tiktok.com.example.com/@handle/video/123')).toBe(false);
      expect(isValidTikTokVideoUrl('https://tiktok.com@evil.com/@handle/video/123')).toBe(false);
      expect(isValidTikTokVideoUrl('https://vm.tiktok.com/ZM12345/')).toBe(false);
      expect(isValidTikTokVideoUrl('https://vt.tiktok.com/ZS12345/')).toBe(false);
      expect(isValidTikTokVideoUrl('https://www.tiktok.com/@handle/photo/123')).toBe(false);
      expect(isValidTikTokVideoUrl('not-a-url')).toBe(false);
    });
  });
});

import { describe, expect, it, vi } from 'vitest';
import { importSourceVideos } from '../../../../src/modules/places/import-source-videos.ts';

function createInMemoryDb(lookupResults: Array<Array<{ id: string }>>) {
  const stored: Array<{
    id: string;
    placeId: string;
    videoUrl: string;
    creator: string | null;
    coverUrl: string | null;
  }> = [];

  const limitMock = vi.fn();
  for (const res of lookupResults) {
    limitMock.mockResolvedValueOnce(res);
  }

  const db = {
    select: vi.fn(() => ({
      from: vi.fn().mockReturnThis(),
      where: vi.fn(() => ({
        limit: limitMock,
      })),
    })),
    insert: vi.fn(() => ({
      values: vi.fn((row: (typeof stored)[number]) => ({
        onConflictDoNothing: vi.fn(() => ({
          returning: vi.fn(async () => {
            const exists = stored.some(
              (s) => s.placeId === row.placeId && s.videoUrl === row.videoUrl,
            );
            if (exists) {
              return [];
            }
            stored.push(row);
            return [{ id: row.id }];
          }),
        })),
      })),
    })),
  };

  return { db, stored };
}

describe('importSourceVideos', () => {
  it('imports valid mentions, skips/logs invalid links and unmatched places, and is idempotent', async () => {
    const { db, stored } = createInMemoryDb([
      [{ id: 'place-1' }],
      [],
      [{ id: 'place-1' }],
      [],
    ]);
    const logger = { info: vi.fn(), warn: vi.fn() };

    const dataset = [
      {
        place_id: 'place-1',
        mentions: [
          {
            creator: '@alice',
            video_url: 'https://www.tiktok.com/@alice/video/111',
            cover_url: 'https://cdn.example.com/111.jpg',
          },
          {
            creator: null,
            video_url: 'https://www.tiktok.com/@bob/video/222',
            cover_url: '',
          },
          {
            creator: '@bad1',
            video_url: 'https://youtube.com/watch?v=123',
            cover_url: null,
          },
          {
            creator: '@bad2',
            video_url: 'http://www.tiktok.com/@handle/video/333',
            cover_url: null,
          },
          {
            creator: '@bad3',
            video_url: 'https://tiktok.com.example.com/@handle/video/444',
            cover_url: null,
          },
        ],
      },
      {
        place_id: 'missing-place',
        mentions: [
          {
            creator: '@carol',
            video_url: 'https://www.tiktok.com/@carol/video/555',
            cover_url: null,
          },
        ],
      },
    ];

    const firstRun = await importSourceVideos(db as never, dataset, logger);
    expect(firstRun).toEqual({
      inserted: 2,
      skippedDuplicate: 0,
      skippedInvalidUrl: 3,
      skippedUnmatchedPlace: 1,
    });
    expect(stored).toHaveLength(2);
    expect(stored[0]).toMatchObject({
      placeId: 'place-1',
      videoUrl: 'https://www.tiktok.com/@alice/video/111',
      creator: '@alice',
      coverUrl: 'https://cdn.example.com/111.jpg',
    });
    expect(stored[1]).toMatchObject({
      placeId: 'place-1',
      videoUrl: 'https://www.tiktok.com/@bob/video/222',
      creator: null,
      coverUrl: null,
    });
    expect(logger.warn).toHaveBeenCalledTimes(4);

    // Running twice gives the exact same stored result with 0 new inserts
    const secondRun = await importSourceVideos(db as never, dataset, logger);
    expect(secondRun).toEqual({
      inserted: 0,
      skippedDuplicate: 2,
      skippedInvalidUrl: 3,
      skippedUnmatchedPlace: 1,
    });
    expect(stored).toHaveLength(2);
  });
});

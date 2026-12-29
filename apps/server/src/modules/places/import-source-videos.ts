import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { AppDatabase } from '../../database.ts';
import { place, placeSourceVideo } from '../../db/schema.ts';
import { isValidTikTokVideoUrl } from '../../domain/places/places.ts';

export interface DatasetMention {
  creator?: unknown;
  video_url?: unknown;
  cover_url?: unknown;
}

export interface DatasetPlace {
  place_id?: unknown;
  place_name?: unknown;
  mentions?: unknown;
}

export interface ImportLogger {
  info(message: string): void;
  warn(message: string): void;
}

export interface ImportSourceVideosResult {
  inserted: number;
  skippedDuplicate: number;
  skippedInvalidUrl: number;
  skippedUnmatchedPlace: number;
}

function normalizeOptionalText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function extractPlaces(dataset: unknown): DatasetPlace[] {
  if (Array.isArray(dataset)) {
    return dataset as DatasetPlace[];
  }
  if (
    dataset &&
    typeof dataset === 'object' &&
    Array.isArray((dataset as { places?: unknown }).places)
  ) {
    return (dataset as { places: DatasetPlace[] }).places;
  }
  throw new Error('Dataset must be an array of places or an object with a "places" array');
}

/**
 * Imports TikTok source videos from final_dataset.json records into place_source_video.
 * Idempotent: duplicate (place_id, video_url) pairs are ignored.
 * Invalid URLs and mentions for unknown places are logged and skipped.
 */
export async function importSourceVideos(
  db: AppDatabase,
  dataset: unknown,
  logger: ImportLogger = console,
): Promise<ImportSourceVideosResult> {
  const records = extractPlaces(dataset);
  const result: ImportSourceVideosResult = {
    inserted: 0,
    skippedDuplicate: 0,
    skippedInvalidUrl: 0,
    skippedUnmatchedPlace: 0,
  };

  for (const record of records) {
    const placeId = normalizeOptionalText(record.place_id);
    const mentions = Array.isArray(record.mentions)
      ? (record.mentions as DatasetMention[])
      : [];

    if (mentions.length === 0) {
      continue;
    }

    if (!placeId) {
      logger.warn(
        `[import-source-videos] skipping ${mentions.length} mention(s): missing place_id`,
      );
      result.skippedUnmatchedPlace += mentions.length;
      continue;
    }

    const existingPlace = await db
      .select({ id: place.id })
      .from(place)
      .where(eq(place.id, placeId))
      .limit(1);

    if (existingPlace.length === 0) {
      logger.warn(
        `[import-source-videos] skipping ${mentions.length} mention(s): place "${placeId}" not found`,
      );
      result.skippedUnmatchedPlace += mentions.length;
      continue;
    }

    for (const mention of mentions) {
      if (!mention || typeof mention !== 'object') {
        logger.warn(
          `[import-source-videos] skipping invalid mention for place "${placeId}"`,
        );
        result.skippedInvalidUrl += 1;
        continue;
      }

      if (!isValidTikTokVideoUrl(mention.video_url)) {
        logger.warn(
          `[import-source-videos] skipping invalid TikTok video_url for place "${placeId}": ${String(mention.video_url)}`,
        );
        result.skippedInvalidUrl += 1;
        continue;
      }

      const videoUrl = (mention.video_url as string).trim();
      const creator = normalizeOptionalText(mention.creator);
      const coverUrl = normalizeOptionalText(mention.cover_url);

      const insertedRows = await db
        .insert(placeSourceVideo)
        .values({
          id: randomUUID(),
          placeId,
          videoUrl,
          creator,
          coverUrl,
        })
        .onConflictDoNothing({
          target: [placeSourceVideo.placeId, placeSourceVideo.videoUrl],
        })
        .returning({ id: placeSourceVideo.id });

      if (insertedRows.length > 0) {
        result.inserted += 1;
      } else {
        result.skippedDuplicate += 1;
      }
    }
  }

  logger.info(
    `[import-source-videos] complete: inserted=${result.inserted}, duplicate=${result.skippedDuplicate}, invalidUrl=${result.skippedInvalidUrl}, unmatchedPlace=${result.skippedUnmatchedPlace}`,
  );
  return result;
}

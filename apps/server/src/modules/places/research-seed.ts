import { Effect } from 'effect';
import { sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { extractRows } from '../../common/db.ts';
import {
  DbFailure,
  runInTransaction,
  tryDb,
  type EffectTransactionClient,
} from '../../common/effect/index.ts';
import { ERROR_CODES } from '../../common/errors/codes.ts';
import type { AppDatabase } from '../../database.ts';
import { area, clip, place } from '../../db/schema.ts';
import {
  planResearchSeed,
  type MissingClip,
  type ResearchAreaRow,
  type ResearchClipRow,
  type ResearchData,
  type ResearchPlaceRow,
  type ResearchSeed,
  type SkippedPlace,
} from '../../domain/places/research-places.ts';
import { domainError, type DomainError } from '../../domain/shared/errors.ts';
import { err, ok, type Result } from '../../domain/shared/result.ts';

export type UpsertCounts = { inserted: number; updated: number; unchanged: number };

export type ResearchSeedReport = {
  areas: UpsertCounts;
  clips: UpsertCounts;
  places: UpsertCounts;
  skippedPlaces: SkippedPlace[];
  missingClips: MissingClip[];
};

/** The research database URL, or why the seed cannot start. */
export function researchDatabaseUrl(
  env: Record<string, string | undefined>,
): Result<string, DomainError> {
  for (const name of ['RESEARCH_DATABASE_URL', 'DATABASE_URL']) {
    if (!env[name]?.trim()) {
      return err(domainError(ERROR_CODES.VALIDATION_ERROR, `${name} is not set`, 400));
    }
  }
  return ok(env.RESEARCH_DATABASE_URL!.trim());
}

// Asks the servers, because two different URLs can still reach the same database.
function databaseIdentity(db: AppDatabase): Effect.Effect<string, DbFailure> {
  return tryDb(() =>
    db.execute(sql`
      select concat_ws(' ', current_database(), extract(epoch from pg_postmaster_start_time())) as identity
    `),
  ).pipe(Effect.map((result) => extractRows<{ identity: string }>(result)[0]!.identity));
}

// Names each column on purpose: clip transcripts and notes must never leave the research database.
function readResearch(research: AppDatabase): Effect.Effect<ResearchData, DbFailure> {
  return tryDb(() =>
    research.transaction(
      async (tx) => ({
        areas: extractRows<ResearchAreaRow>(
          await tx.execute(sql`select district, district_km from tvna.areas order by district`),
        ),
        clips: extractRows<ResearchClipRow>(
          await tx.execute(sql`
            select clip_id, source_creator, source_url, source_cover_url
            from tvna.clips order by clip_id
          `),
        ),
        places: extractRows<ResearchPlaceRow>(
          await tx.execute(sql`
            select place_id, place_name, area, google_maps_url, popularity, category, price_range,
              area_description, opening_hours, menu_items, photos, mentions,
              published_at::text as published_at
            from tvna.final_dataset order by place_id
          `),
        ),
      }),
      { accessMode: 'read only', isolationLevel: 'repeatable read' },
    ),
  );
}

function excluded(column: PgColumn): SQL {
  return sql`excluded.${sql.identifier(column.name)}`;
}

// Leaves a row alone, updated_at included, when the research values are the same.
function anyChanged(columns: PgColumn[]): SQL {
  return sql`(${sql.join(columns, sql`, `)}) is distinct from (${sql.join(columns.map(excluded), sql`, `)})`;
}

// xmax is 0 only on a freshly inserted row version; unchanged rows are not returned at all.
const inserted = sql<boolean>`(xmax = 0)`;

function countUpserts(total: number, written: { inserted: boolean }[]): UpsertCounts {
  const insertedCount = written.filter((row) => row.inserted).length;
  return {
    inserted: insertedCount,
    updated: written.length - insertedCount,
    unchanged: total - written.length,
  };
}

function upsertAreas(tx: EffectTransactionClient, rows: ResearchSeed['areas']) {
  return tryDb(async () =>
    countUpserts(
      rows.length,
      rows.length === 0
        ? []
        : await tx
            .insert(area)
            .values(rows)
            .onConflictDoUpdate({
              target: area.district,
              set: { districtKm: excluded(area.districtKm) },
              setWhere: anyChanged([area.districtKm]),
            })
            .returning({ inserted }),
    ),
  );
}

function upsertClips(tx: EffectTransactionClient, rows: ResearchSeed['clips']) {
  return tryDb(async () =>
    countUpserts(
      rows.length,
      rows.length === 0
        ? []
        : await tx
            .insert(clip)
            .values(rows)
            .onConflictDoUpdate({
              target: clip.clipId,
              set: {
                creator: excluded(clip.creator),
                videoUrl: excluded(clip.videoUrl),
                coverUrl: excluded(clip.coverUrl),
              },
              setWhere: anyChanged([clip.creator, clip.videoUrl, clip.coverUrl]),
            })
            .returning({ inserted }),
    ),
  );
}

// The columns research owns. Every other place column belongs to the website and is never written
// here, except lat and lng, which `upsertPlaces` only fills while both are empty.
const researchPlaceColumns = {
  name: place.name,
  area: place.area,
  category: place.category,
  categoryId: place.categoryId,
  photos: place.photos,
  priceRange: place.priceRange,
  openingHours: place.openingHours,
  googleMapsUrl: place.googleMapsUrl,
  popularity: place.popularity,
  areaDescription: place.areaDescription,
  menuItems: place.menuItems,
  mentions: place.mentions,
  publishedAt: place.publishedAt,
} satisfies Record<keyof Omit<ResearchSeed['places'][number], 'id' | 'lat' | 'lng'>, PgColumn>;

// Coordinates are a pair: half of one is never completed from the research link.
const noCoordinates = sql`(${place.lat} is null and ${place.lng} is null)`;

function fillCoordinate(column: PgColumn): SQL {
  return sql`case when ${noCoordinates} then ${excluded(column)} else ${column} end`;
}

function upsertPlaces(tx: EffectTransactionClient, rows: ResearchSeed['places']) {
  return tryDb(async () =>
    countUpserts(
      rows.length,
      rows.length === 0
        ? []
        : await tx
            .insert(place)
            .values(rows)
            .onConflictDoUpdate({
              target: place.id,
              set: {
                ...Object.fromEntries(
                  Object.entries(researchPlaceColumns).map(([key, column]) => [
                    key,
                    excluded(column),
                  ]),
                ),
                lat: fillCoordinate(place.lat),
                lng: fillCoordinate(place.lng),
                updatedAt: sql`now()`,
              },
              setWhere: sql`${anyChanged(Object.values(researchPlaceColumns))}
                or (${noCoordinates} and ${excluded(place.lat)} is not null)`,
            })
            .returning({ inserted }),
    ),
  );
}

/**
 * Copies areas, clips and places from the research database into the website database.
 * Safe to repeat: rows keep their ids, and only rows whose research values changed, or whose empty
 * coordinates can now be filled, are updated.
 */
export function seedFromResearch(
  research: AppDatabase,
  website: AppDatabase,
): Effect.Effect<ResearchSeedReport, DomainError | DbFailure> {
  return Effect.gen(function* () {
    if ((yield* databaseIdentity(research)) === (yield* databaseIdentity(website))) {
      return yield* Effect.fail(
        domainError(
          ERROR_CODES.VALIDATION_ERROR,
          'RESEARCH_DATABASE_URL and DATABASE_URL point to the same database',
          400,
        ),
      );
    }

    const seed = planResearchSeed(yield* readResearch(research));

    return yield* runInTransaction(website, (tx) =>
      Effect.gen(function* () {
        return {
          areas: yield* upsertAreas(tx, seed.areas),
          clips: yield* upsertClips(tx, seed.clips),
          places: yield* upsertPlaces(tx, seed.places),
          skippedPlaces: seed.skippedPlaces,
          missingClips: seed.missingClips,
        };
      }),
    );
  });
}

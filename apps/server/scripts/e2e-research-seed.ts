import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  paginatedPlacesSchema,
  placeSchema,
  planSchema,
  planShareSchema,
} from '@repo/contracts';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Effect } from 'effect';
import type { Pool } from 'pg';
import { z } from 'zod';
import { AppModule } from '../src/app.module.ts';
import { databaseErrorMessage } from '../src/common/db.ts';
import { DbFailure } from '../src/common/effect/index.ts';
import { db, pool } from '../src/database.ts';
import { schema } from '../src/db/schema.ts';
import {
  seedFromResearch,
  type ResearchSeedReport,
} from '../src/modules/places/research-seed.ts';
import {
  assert,
  assertEqual,
  requireLocalDatabase,
  withThrowawayDatabase,
} from './e2e-support.ts';

const ORIGIN = 'http://localhost:3000';
const RESEARCH_DB = 'tvna_research_e2e';
const PLACE = 'e2e-place';
const BARE_PLACE = 'e2e-bare-place';
const PIN_LINK =
  'https://www.google.com/maps/place/Stall/@11.58,104.87,17z/data=!8m2!3d11.5821775!4d104.8805887';
const SHORT_LINK = 'https://maps.app.goo.gl/AbC123';
// lat and lng are `real` columns, which keep about seven digits.
const PIN = { lat: 11.582177, lng: 104.88059 };

async function removeSeededRows(): Promise<void> {
  await pool.query(`delete from day_plan where title = 'e2e research seed'`);
  await pool.query(`delete from place where id like 'e2e-%'`);
  await pool.query(`delete from clip where clip_id like 'e2e-%'`);
}

async function createResearch(research: Pool): Promise<void> {
  await research.query(`
    create schema tvna;
    create table tvna.areas (district text primary key, district_km text not null);
    create table tvna.clips (clip_id text primary key, source_creator text, source_url text,
      source_cover_url text, stt_transcript text);
    create table tvna.final_dataset (
      place_id text primary key, place_name text, area text references tvna.areas (district),
      google_maps_url text, popularity integer not null default 0,
      category text[] not null default '{}', price_range text[] not null default '{}',
      area_description text[] not null default '{}', opening_hours text[] not null default '{}',
      menu_items text[] not null default '{}', photos jsonb not null default '[]',
      mentions jsonb not null default '[]', published_at timestamptz not null default now());
    insert into tvna.areas values ('Daun Penh', 'ដូនពេញ');
    insert into tvna.clips values
      ('e2e-clip', '@maker', 'https://video.test/1', 'https://cover.test/1', 'private words'),
      ('e2e-unused-clip', '@other', 'https://video.test/2', null, null);
    insert into tvna.final_dataset
      (place_id, place_name, area, category, price_range, opening_hours, photos, mentions) values
      ('${PLACE}', 'Noodle Stall', 'Daun Penh', '{street_food}', '{$1-5}', '{Mon 7-9,Sun 8-9}',
        '[{"url": "https://img.test/1", "source": "s", "credit": "c"}]',
        '[{"clip_id": "e2e-clip", "speaker_opinion": "good"}, {"clip_id": "e2e-gone"}]'),
      ('${BARE_PLACE}', 'Bare Place', 'Daun Penh', '{}', '{}', '{}', '[]', '[]'),
      ('e2e-broken', 'Broken', 'Daun Penh', '{}', '{}', '{}', '[null]', '[]'),
      ('e2e-no-area', 'Nowhere', null, '{}', '{}', '{}', '[]', '[{"clip_id": "e2e-unused-clip"}]');
    update tvna.final_dataset set google_maps_url = '${PIN_LINK}' where place_id = '${PLACE}';
    update tvna.final_dataset set google_maps_url = '${SHORT_LINK}' where place_id = '${BARE_PLACE}';
  `);
}

async function coordinates(): Promise<unknown[]> {
  const { rows } = await pool.query(
    `select lat, lng, updated_at::text from place where id in ($1, $2) order by id desc`,
    [PLACE, BARE_PLACE],
  );
  return rows;
}

// Runs on the two places already seeded, and leaves PLACE with the pin's coordinates.
async function checkCoordinates(
  research: Pool,
  seed: () => Promise<ResearchSeedReport>,
): Promise<void> {
  const position = async () =>
    (await coordinates()).map((row) => {
      const { lat, lng } = row as { lat: number | null; lng: number | null };
      return [lat, lng];
    });
  const pinned = [PIN.lat, PIN.lng];
  const empty = [null, null];
  assertEqual(await position(), [pinned, empty], 'coordinates on insert: pin and short link');

  // As seeded before coordinates were derived.
  await pool.query(`update place set lat = null, lng = null where id = $1`, [PLACE]);
  const filled = await seed();
  assertEqual(filled.places, { inserted: 0, updated: 1, unchanged: 1 }, 'fill coordinates');
  assertEqual(await position(), [pinned, empty], 'filled coordinates');

  const before = await coordinates();
  const rerun = await seed();
  assertEqual(rerun.places, { inserted: 0, updated: 0, unchanged: 2 }, 'rerun after filling');
  assertEqual(await coordinates(), before, 'rerun leaves coordinates and updated_at alone');

  // Coordinates the website already has, even only one of them, are never replaced.
  for (const [lat, lng] of [[1.5, 2.5], [1.5, null], [null, 2.5]]) {
    await pool.query(`update place set lat = $2, lng = $3 where id = $1`, [PLACE, lat, lng]);
    const kept = await seed();
    assertEqual(kept.places, { inserted: 0, updated: 0, unchanged: 2 }, 'website coordinates');
    assertEqual((await position())[0], [lat, lng], 'website coordinates kept');

    await research.query(
      `update tvna.final_dataset set popularity = popularity + 1 where place_id = $1`,
      [PLACE],
    );
    assertEqual((await seed()).places.updated, 1, 'research change');
    assertEqual((await position())[0], [lat, lng], 'website coordinates kept on update');
  }

  await pool.query(`update place set lat = null, lng = null where id = $1`, [PLACE]);
  await seed();
}

async function checkSeed(research: Pool): Promise<void> {
  const researchDb = drizzle({ client: research, schema });
  const seed = () => Effect.runPromise(seedFromResearch(researchDb, db));

  const first = await seed();
  assertEqual(first.places, { inserted: 2, updated: 0, unchanged: 0 }, 'first run places');
  assertEqual(first.clips, { inserted: 1, updated: 0, unchanged: 0 }, 'first run clips');
  assertEqual(
    first.skippedPlaces.map((p) => [p.id, p.reason]),
    [['e2e-broken', 'malformed photos'], ['e2e-no-area', 'no area']],
    'skipped places',
  );
  assertEqual(first.missingClips.map((c) => c.clipId), ['e2e-gone'], 'missing clips');

  const second = await seed();
  assertEqual(second.places, { inserted: 0, updated: 0, unchanged: 2 }, 'rerun places');
  assertEqual(second.clips, { inserted: 0, updated: 0, unchanged: 1 }, 'rerun clips');

  await checkCoordinates(research, seed);

  await pool.query(
    `update place set name_km = 'ខ្មែរ', rating = 4.5, is_partnered = true, address = 'St 1',
      tags = '{mine}' where id = $1`,
    [PLACE],
  );
  await research.query(
    `update tvna.final_dataset set place_name = 'Noodle House' where place_id = $1`,
    [PLACE],
  );
  const third = await seed();
  assertEqual(third.places, { inserted: 0, updated: 1, unchanged: 1 }, 'changed place');
  const { rows } = await pool.query(
    'select name, name_km, rating, is_partnered, address, tags from place where id = $1',
    [PLACE],
  );
  assertEqual(
    rows,
    [{ name: 'Noodle House', name_km: 'ខ្មែរ', rating: 4.5, is_partnered: true, address: 'St 1', tags: ['mine'] }],
    'website-only columns after an update',
  );

  const same = await Effect.runPromise(Effect.result(seedFromResearch(db, db)));
  assert(
    same._tag === 'Failure' && 'code' in same.failure && same.failure.code === 'VALIDATION_ERROR',
    'one database as both source and target should be refused',
  );

  // nextval() writes, so reading this view works only if the seed's transaction is not read-only.
  await research.query(`
    create sequence tvna.writes;
    alter table tvna.areas rename to areas_table;
    create view tvna.areas as
      select district, district_km from tvna.areas_table where nextval('tvna.writes') > 0`);
  const write = await Effect.runPromise(Effect.result(seedFromResearch(researchDb, db)));
  assert(
    write._tag === 'Failure' &&
      write.failure instanceof DbFailure &&
      databaseErrorMessage(write.failure.cause).includes('read-only transaction'),
    'writing to the research database should be refused',
  );
}

async function checkSearch(base: string): Promise<void> {
  const search = async (query: string) => {
    const response = await fetch(`${base}/api/v1/places?q=e2e%20search&${query}`);
    return paginatedPlacesSchema.parse(await response.json()).items.map((item) => item.id);
  };

  // Same creation time and no rating, stored in reverse, so only the id can order them.
  await pool.query(`
    insert into place (id, name, area, category_id, price_range, rating, created_at)
    select 'e2e-tie-' || n, 'e2e search', 'Daun Penh', 'eat', '{$1-5}'::text[], null::real, timestamp '2026-01-01'
    from generate_series(6, 1, -1) n
    union all
    select 'e2e-rated', 'e2e search', 'Daun Penh', 'eat', '{$$}', 3, timestamp '2025-01-01'`);

  const pages: string[] = [];
  for (const page of [1, 2, 3, 4]) pages.push(...(await search(`limit=2&page=${page}`)));
  assertEqual(
    pages,
    ['e2e-rated', ...[1, 2, 3, 4, 5, 6].map((n) => `e2e-tie-${n}`)],
    'rated places first, then each unrated place exactly once',
  );
  assertEqual(await search('price_level=$$'), ['e2e-rated'], 'price filter');
}

async function checkApi(base: string): Promise<void> {
  const get = async (path: string): Promise<unknown> =>
    (await fetch(`${base}${path}`)).json();

  const place = placeSchema.parse(await get(`/api/v1/places/${PLACE}`));
  assertEqual(
    [place.category, place.categoryId, place.image, place.photos, place.hours, place.priceLevel],
    ['Street food', 'eat', 'https://img.test/1', ['https://img.test/1'], 'Mon 7-9, Sun 8-9', null],
    'place response',
  );
  assertEqual([place.googleMapsUrl, place.lat, place.lng], [PIN_LINK, PIN.lat, PIN.lng], 'place link');
  const short = placeSchema.parse(await get(`/api/v1/places/${BARE_PLACE}`));
  assertEqual([short.googleMapsUrl, short.lat, short.lng], [SHORT_LINK, null, null], 'short link');
  const found = paginatedPlacesSchema.parse(
    await get('/api/v1/places?q=Noodle%20House'),
  );
  assertEqual(found.items.map((p) => p.id), [PLACE], 'place search');
  assertEqual(found.items.map((p) => p.googleMapsUrl), [PIN_LINK], 'place search link');

  await pool.query(`update place set google_maps_url = 'javascript:alert(1)' where id = $1`, [
    BARE_PLACE,
  ]);
  const unsafe = placeSchema.parse(await get(`/api/v1/places/${BARE_PLACE}`));
  assertEqual(unsafe.googleMapsUrl, null, 'unsafe link');

  const signIn = await fetch(`${base}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }),
  });
  assert(signIn.status === 200, 'admin sign-in should succeed');
  const cookie = signIn.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
  const created = await fetch(`${base}/api/v1/plans`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN, cookie },
    body: JSON.stringify({
      title: 'e2e research seed',
      items: [{ placeId: PLACE }, { placeId: BARE_PLACE }],
    }),
  });
  assert(created.status === 201, `plan create should be 201 (got ${created.status})`);
  const { plan } = z.object({ plan: planSchema }).parse(await created.json());
  assertEqual(
    plan.items.map((item) => item.image),
    ['https://img.test/1', ''],
    'plan images, with and without a photo',
  );
  const saved = z
    .object({ plan: planSchema })
    .parse(await (await fetch(`${base}/api/v1/plans/${plan.id}`, { headers: { cookie } })).json());
  assertEqual(
    saved.plan.items.map((item) => [item.lat, item.lng]),
    [[PIN.lat, PIN.lng], [null, null]],
    'saved plan coordinates come from the place',
  );

  const share = await fetch(`${base}/api/v1/plans/${plan.id}/share`, {
    method: 'POST',
    headers: { origin: ORIGIN, cookie },
  });
  const { token } = planShareSchema.parse(await share.json());
  const links = async (path: string, headers?: Record<string, string>) =>
    z
      .object({ plan: planSchema })
      .parse(await (await fetch(`${base}${path}`, { headers })).json())
      .plan.items.map((item) => item.googleMapsUrl);
  const readPlans = async (expected: (string | null)[], message: string) => {
    assertEqual(await links(`/api/v1/plans/${plan.id}`, { cookie }), expected, `saved ${message}`);
    assertEqual(await links(`/api/v1/plans/shared/${token}`), expected, `shared ${message}`);
  };

  assertEqual(
    plan.items.map((item) => item.googleMapsUrl),
    [PIN_LINK, null],
    'new plan links, one of them unsafe',
  );
  await readPlans([PIN_LINK, null], 'plan links, one of them unsafe');
  await pool.query(`update place set google_maps_url = $2 where id = $1`, [BARE_PLACE, SHORT_LINK]);
  await readPlans([PIN_LINK, SHORT_LINK], 'plan links');
}

async function main(): Promise<void> {
  requireLocalDatabase();
  await removeSeededRows();
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), {
    bodyParser: false,
    logger: false,
  });

  try {
    await withThrowawayDatabase(RESEARCH_DB, async (research) => {
      await createResearch(research);
      await checkSeed(research);
    });
    await app.listen({ port: 0, host: '127.0.0.1' });
    const base = await app.getUrl();
    await checkApi(base);
    await checkSearch(base);
    console.log('[e2e-research-seed] PASS: seed, rerun, coordinates, update, read-only, API shape, search');
  } finally {
    await removeSeededRows();
    await app.close();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('[e2e-research-seed] FAIL:', error);
    process.exit(1);
  });

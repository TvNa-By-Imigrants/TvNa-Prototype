import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { paginatedPlacesSchema, placeSchema, planSchema } from '@repo/contracts';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Effect } from 'effect';
import { Pool } from 'pg';
import { z } from 'zod';
import { AppModule } from '../src/app.module.ts';
import { db, pool } from '../src/database.ts';
import { schema } from '../src/db/schema.ts';
import { seedFromResearch } from '../src/modules/places/research-seed.ts';

const ORIGIN = 'http://localhost:3000';
const RESEARCH_DB = 'tvna_research_e2e';
const PLACE = 'e2e-place';
const BARE_PLACE = 'e2e-bare-place';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

function assertEqual(actual: unknown, expected: unknown, message: string): void {
  const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)];
  assert(a === e, `${message}: expected ${e}, got ${a}`);
}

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
      ('e2e-no-area', 'Nowhere', null, '{}', '{}', '{}', '[]', '[{"clip_id": "e2e-unused-clip"}]');
  `);
}

async function checkSeed(research: Pool): Promise<void> {
  const researchDb = drizzle({ client: research, schema });
  const seed = () => Effect.runPromise(seedFromResearch(researchDb, db));

  const first = await seed();
  assertEqual(first.places, { inserted: 2, updated: 0, unchanged: 0 }, 'first run places');
  assertEqual(first.clips, { inserted: 1, updated: 0, unchanged: 0 }, 'first run clips');
  assertEqual(first.skippedPlaces.map((p) => p.id), ['e2e-no-area'], 'skipped places');
  assertEqual(first.missingClips.map((c) => c.clipId), ['e2e-gone'], 'missing clips');

  const second = await seed();
  assertEqual(second.places, { inserted: 0, updated: 0, unchanged: 2 }, 'rerun places');
  assertEqual(second.clips, { inserted: 0, updated: 0, unchanged: 1 }, 'rerun clips');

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
  const found = paginatedPlacesSchema.parse(
    await get('/api/v1/places?q=Noodle%20House'),
  );
  assertEqual(found.items.map((p) => p.id), [PLACE], 'place search');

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
}

async function main(): Promise<void> {
  assert(process.env.DATABASE_URL, 'DATABASE_URL required');
  const researchUrl = new URL(process.env.DATABASE_URL);
  researchUrl.pathname = `/${RESEARCH_DB}`;

  await removeSeededRows();
  await pool.query(`drop database if exists ${RESEARCH_DB}`);
  await pool.query(`create database ${RESEARCH_DB}`);
  const research = new Pool({ connectionString: researchUrl.href });
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), {
    bodyParser: false,
    logger: false,
  });

  try {
    await createResearch(research);
    await checkSeed(research);
    await app.listen({ port: 0, host: '127.0.0.1' });
    await checkApi(await app.getUrl());
    console.log('[e2e-research-seed] PASS: first run, rerun, update, API shape');
  } finally {
    await research.end();
    await removeSeededRows();
    await pool.query(`drop database ${RESEARCH_DB}`);
    await app.close();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('[e2e-research-seed] FAIL:', error);
    process.exit(1);
  });

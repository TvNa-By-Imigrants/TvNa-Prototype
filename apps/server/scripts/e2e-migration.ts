import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Pool } from 'pg';
import { pgErrorCode } from '../src/common/db.ts';
import {
  assert,
  assertEqual,
  requireLocalDatabase,
  withThrowawayDatabase,
} from './e2e-support.ts';

const MIGRATIONS = fileURLToPath(new URL('../drizzle', import.meta.url));
const DATABASE = 'tvna_migration_e2e';

const DISTRICTS = [
  ['Boeng Keng Kang', 'បឹងកេងកង'],
  ['Chamkar Mon', 'ចំការមន'],
  ['Chbar Ampov', 'ច្បារអំពៅ'],
  ['Chrouy Changvar', 'ជ្រោយចង្វារ'],
  ['Dangkao', 'ដង្កោ'],
  ['Daun Penh', 'ដូនពេញ'],
  ['Kamboul', 'កំបូល'],
  ['Mean Chey', 'មានជ័យ'],
  ['Pou Senchey', 'ពោធិ៍សែនជ័យ'],
  ['Prampi Makara', 'ប្រាំពីរមករា'],
  ['Prek Pnov', 'ព្រែកព្នៅ'],
  ['Russey Keo', 'ឫស្សីកែវ'],
  ['Sen Sok', 'សែនសុខ'],
  ['Tuol Kouk', 'ទួលគោក'],
];

// Applies migrations up to and including `last`, as an older release would have.
async function migrateTo(database: Pool, last: number): Promise<void> {
  const folder = await mkdtemp(join(tmpdir(), 'tvna-migrations-'));
  try {
    await cp(MIGRATIONS, folder, { recursive: true });
    const journalPath = join(folder, 'meta/_journal.json');
    const journal = JSON.parse(await readFile(journalPath, 'utf8')) as {
      entries: { idx: number }[];
    };
    journal.entries = journal.entries.filter((entry) => entry.idx <= last);
    await writeFile(journalPath, JSON.stringify(journal));
    await migrate(drizzle({ client: database }), { migrationsFolder: folder });
  } finally {
    await rm(folder, { recursive: true });
  }
}

async function insertOldPlaces(database: Pool): Promise<void> {
  await database.query(`
    insert into "user" (id, name, email) values ('u', 'U', 'u@example.test');
    insert into place (id, name, area, category, category_id, image, photos, price_level, hours, rating) values
      ('1-cover-first', 'A', 'BKK1', 'Cafe', 'cafe', 'a', '{a,b}', '$$', '8 AM - 9 PM', 4.5),
      ('2-cover-missing', 'B', 'Toul Kork', 'Restaurant', 'eat', 'main', '{b,c}', null, null, null),
      ('3-cover-middle', 'C', 'Doun Penh', 'Park & Cafe', 'visit', 'm', '{x,m,y}', '$', null, null),
      ('4-cover-empty', 'D', 'Chamkar Mon', 'Hotel', 'stay', '', '{p}', null, '24 Hours', null),
      ('5-cover-only', 'E', 'Daun Penh', 'Hotel', 'stay', 'only', '{}', null, null, null);
    update place set name_km = 'ខ្មែរ', province = 'Kandal', reviews_count = 7, is_24_hours = true,
      is_partnered = true, address = 'St 1', description = 'Quiet', lat = 11.5, lng = 104.5, tags = '{x,y}',
      created_at = '2026-01-01', updated_at = '2026-01-02' where id = '1-cover-first';
    insert into day_plan (id, user_id, title) values ('plan', 'u', 'Plan');
    insert into itinerary_item (id, plan_id, place_id, position, start_time) values
      ('item-1', 'plan', '2-cover-missing', 0, '09:00'), ('item-2', 'plan', '1-cover-first', 1, null);
  `);
}

async function checkConversion(database: Pool): Promise<void> {
  await migrateTo(database, 9);
  await insertOldPlaces(database);
  await migrateTo(database, 10);

  const districts = await database.query({
    text: 'select district, district_km from area order by district',
    rowMode: 'array',
  });
  assertEqual(districts.rows, DISTRICTS, 'districts');

  const places = await database.query({
    text: `
      select id, area, category, price_range, opening_hours, rating,
        array(select p->>'url' from jsonb_array_elements(photos) with ordinality t(p, n) order by n)
      from place order by id`,
    rowMode: 'array',
  });
  assertEqual(
    places.rows,
    [
      ['1-cover-first', 'Boeng Keng Kang', ['Cafe'], ['$$'], ['8 AM - 9 PM'], 4.5, ['a', 'b']],
      ['2-cover-missing', 'Tuol Kouk', ['Restaurant'], null, null, null, ['main', 'b', 'c']],
      ['3-cover-middle', 'Daun Penh', ['Park & Cafe'], ['$'], null, null, ['m', 'x', 'y']],
      ['4-cover-empty', 'Chamkar Mon', ['Hotel'], null, ['24 Hours'], null, ['p']],
      ['5-cover-only', 'Daun Penh', ['Hotel'], null, null, null, ['only']],
    ],
    'converted places',
  );

  const photo = await database.query(
    `select photos->1 as photo from place where id = '1-cover-first'`,
  );
  assertEqual(photo.rows[0].photo, { url: 'b', credit: null, source: null }, 'photo keys');

  const kept = await database.query({
    text: `
      select name, name_km, province, category_id, reviews_count, is_24_hours, is_partnered, address,
        description, lat, lng, tags, created_at::text, updated_at::text
      from place where id = '1-cover-first'`,
    rowMode: 'array',
  });
  assertEqual(
    kept.rows[0],
    ['A', 'ខ្មែរ', 'Kandal', 'cafe', 7, true, true, 'St 1', 'Quiet', 11.5, 104.5, ['x', 'y'],
      '2026-01-01 00:00:00', '2026-01-02 00:00:00'],
    'columns the migration leaves alone',
  );

  const plan = await database.query({
    text: `select i.id, i.start_time, p.name from itinerary_item i
      join place p on p.id = i.place_id where i.plan_id = 'plan' order by i.position`,
    rowMode: 'array',
  });
  assertEqual(plan.rows, [['item-1', '09:00', 'B'], ['item-2', null, 'A']], 'day plan');

  const refused = async (statement: string) =>
    database.query(statement).then(() => undefined, pgErrorCode);
  assert(
    await refused(`delete from place where id = '1-cover-first'`),
    'deleting a place that a plan uses should be refused',
  );
  assertEqual(
    await refused(`update place set area = 'Mars' where id = '5-cover-only'`),
    '23503',
    'an area that is not a district',
  );
}

function runMigrate(databaseUrl: string): { status: number | null; stderr: string } {
  return spawnSync(process.execPath, ['--import', 'tsx', 'scripts/migrate.ts'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: 'utf8',
  });
}

async function describeDatabase(database: Pool): Promise<unknown[]> {
  const columns = await database.query(`
    select table_name, column_name, data_type from information_schema.columns
    where table_schema = 'public' order by 1, 2`);
  const places = await database.query('select * from place order by id');
  const applied = await database.query('select hash from drizzle.__drizzle_migrations order by id');
  return [columns.rows, places.rows, applied.rows];
}

async function checkUnknownArea(database: Pool, url: string): Promise<void> {
  await migrateTo(database, 9);
  await insertOldPlaces(database);
  await database.query(`update place set area = 'Mars' where id = '5-cover-only'`);
  const before = await describeDatabase(database);

  const { status, stderr } = runMigrate(url);

  assertEqual(status, 1, 'exit code for an unknown area');
  assert(
    stderr.includes(`not districts: 'Mars'.`),
    `the unknown area, and only that, should be named: ${stderr}`,
  );
  assertEqual(await describeDatabase(database), before, 'database after a refused migration');
}

function checkConnectionErrors(): void {
  const unset = runMigrate('');
  assertEqual(unset.status, 1, 'exit code without DATABASE_URL');
  assert(unset.stderr.includes('DATABASE_URL is not set'), `unset DATABASE_URL: ${unset.stderr}`);

  // Nothing listens on port 1.
  const refused = runMigrate('postgresql://someone:hidden-password@localhost:1/app');
  assertEqual(refused.status, 1, 'exit code for a refused connection');
  assert(refused.stderr.includes('ECONNREFUSED'), `refused connection: ${refused.stderr}`);
  assert(!refused.stderr.includes('hidden-password'), 'the connection string must stay private');
}

async function main(): Promise<void> {
  requireLocalDatabase();
  checkConnectionErrors();
  await withThrowawayDatabase(DATABASE, checkConversion);
  await withThrowawayDatabase(DATABASE, checkUnknownArea);
  console.log('[e2e-migration] PASS: conversion, unknown area, connection errors');
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('[e2e-migration] FAIL:', error);
    process.exit(1);
  });

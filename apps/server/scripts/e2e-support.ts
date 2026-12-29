import { Client, Pool } from 'pg';
import { pool } from '../src/database.ts';

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

export function assertEqual(actual: unknown, expected: unknown, message: string): void {
  const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)];
  assert(a === e, `${message}: expected ${e}, got ${a}`);
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * Refuses to go on unless DATABASE_URL is on this computer, because these scripts create, change
 * and delete data and a developer's .env may point to a shared database. Call it before any query.
 * Its messages never contain the URL or the host: with an unencoded password, part of it can be
 * read as the host.
 */
export function requireLocalDatabase(): URL {
  const value = process.env.DATABASE_URL?.trim();
  assert(value, 'DATABASE_URL required');

  let host: string;
  let url: URL;
  try {
    // Ask pg, not URL: a `?host=` parameter overrides the host pg connects to.
    host = new Client({ connectionString: value }).host;
    url = new URL(value);
  } catch {
    // The original error repeats the whole URL.
    throw new Error('DATABASE_URL is not a valid PostgreSQL URL');
  }
  assert(
    LOCAL_HOSTS.has(host),
    'this script changes data, so DATABASE_URL must be on localhost, 127.0.0.1 or ::1',
  );
  return url;
}

/** Runs `use` with an empty database next to DATABASE_URL's, and drops it afterwards. */
export async function withThrowawayDatabase(
  name: string,
  use: (database: Pool, url: string) => Promise<void>,
): Promise<void> {
  const url = requireLocalDatabase();
  url.pathname = `/${name}`;

  await pool.query(`drop database if exists ${name}`);
  await pool.query(`create database ${name}`);
  const database = new Pool({ connectionString: url.href });
  try {
    await use(database, url.href);
  } finally {
    await database.end();
    await pool.query(`drop database ${name}`);
  }
}

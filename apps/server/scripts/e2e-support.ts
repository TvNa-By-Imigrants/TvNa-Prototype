import { Pool } from 'pg';
import { pool } from '../src/database.ts';

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

export function assertEqual(actual: unknown, expected: unknown, message: string): void {
  const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)];
  assert(a === e, `${message}: expected ${e}, got ${a}`);
}

/** Runs `use` with an empty database next to DATABASE_URL's, and drops it afterwards. */
export async function withThrowawayDatabase(
  name: string,
  use: (database: Pool, url: string) => Promise<void>,
): Promise<void> {
  assert(process.env.DATABASE_URL, 'DATABASE_URL required');
  const url = new URL(process.env.DATABASE_URL);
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

import { eq, isNull } from 'drizzle-orm';
import { db } from '../src/database.ts';
import { user } from '../src/db/schema.ts';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '')
    .replace(/^_+|_+$/g, '');
}

async function main(): Promise<void> {
  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .where(isNull(user.handle));

  for (const row of rows) {
    const base =
      slugify(row.name || '') ||
      slugify((row.email || '').split('@')[0] ?? '') ||
      'user';

    let handle = base;
    for (let index = 0; index < 5; index += 1) {
      const existing = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.handle, handle))
        .limit(1);
      if (!existing[0]) break;
      handle = `${base}-${index + 2}`;
    }

    await db.update(user).set({ handle }).where(eq(user.id, row.id));
    console.log(`[seed-handles] set handle "${handle}" for ${row.email}`);
  }

  console.log(`[seed-handles] backfilled ${rows.length} user(s)`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('[seed-handles] failed:', error);
    process.exit(1);
  });

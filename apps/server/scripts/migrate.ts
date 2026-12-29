import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { databaseErrorMessage } from '../src/common/db.ts';
import { db } from '../src/database.ts';

// Runs the same migrator as `drizzle-kit migrate`, which exits with code 1 but
// hides the database error, so a migration that refuses to run could not say why.
async function main(): Promise<void> {
  // Without it, pg would quietly try its own default host and database.
  if (!process.env.DATABASE_URL?.trim()) throw new Error('DATABASE_URL is not set');

  await migrate(db, {
    migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)),
  });
  console.log('[migrate] migrations applied');
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('[migrate] failed, nothing was changed:', databaseErrorMessage(error));
    process.exit(1);
  });

import { fileURLToPath } from 'node:url';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db } from '../src/database.ts';

// Runs the same migrator as `drizzle-kit migrate`, which exits with code 1 but
// hides the database error, so a migration that refuses to run could not say why.
async function main(): Promise<void> {
  await migrate(db, {
    migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)),
  });
  console.log('[migrate] migrations applied');
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    // The wrapper's message repeats the whole statement; its cause says what went wrong.
    const cause = error instanceof DrizzleQueryError ? error.cause : error;
    console.error(
      '[migrate] failed, nothing was changed:',
      (cause instanceof Error && cause.message) || cause,
    );
    process.exit(1);
  });

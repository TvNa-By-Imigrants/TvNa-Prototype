import { drizzle } from 'drizzle-orm/node-postgres';
import { Effect } from 'effect';
import { Pool } from 'pg';
import { databaseErrorMessage } from '../src/common/db.ts';
import { DbFailure } from '../src/common/effect/index.ts';
import { db } from '../src/database.ts';
import { schema } from '../src/db/schema.ts';
import {
  researchDatabaseUrl,
  seedFromResearch,
  type UpsertCounts,
} from '../src/modules/places/research-seed.ts';

function describe(counts: UpsertCounts): string {
  return `${counts.inserted} added, ${counts.updated} updated, ${counts.unchanged} unchanged`;
}

async function main(): Promise<void> {
  const url = researchDatabaseUrl(process.env);
  if (!url.ok) throw new Error(url.error.message);

  const research = drizzle({
    client: new Pool({ connectionString: url.value, max: 1 }),
    schema,
  });
  const result = await Effect.runPromise(Effect.result(seedFromResearch(research, db)));
  if (result._tag === 'Failure') {
    const { failure } = result;
    throw new Error(
      failure instanceof DbFailure ? databaseErrorMessage(failure.cause) : failure.message,
    );
  }

  const report = result.success;
  for (const skipped of report.skippedPlaces) {
    console.warn(
      `  ! skipped place: ${skipped.name ?? '(no name)'} (${skipped.id}), it has no ${skipped.missing}`,
    );
  }
  for (const missing of report.missingClips) {
    console.warn(
      `  ! missing clip: ${missing.clipId}, mentioned by ${missing.placeName} (${missing.placeId})`,
    );
  }
  console.log(`[seed-research] areas:  ${describe(report.areas)}`);
  console.log(`[seed-research] clips:  ${describe(report.clips)}, ${report.missingClips.length} missing`);
  console.log(`[seed-research] places: ${describe(report.places)}, ${report.skippedPlaces.length} skipped`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('[seed-research] failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  });

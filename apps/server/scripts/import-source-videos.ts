import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { db } from '../src/database.ts';
import { importSourceVideos } from '../src/modules/places/import-source-videos.ts';

async function main(): Promise<void> {
  const datasetPath = process.argv[2];
  if (!datasetPath) {
    console.error(
      'Usage: npm run import:source-videos -w @repo/server -- <path-to-final_dataset.json>',
    );
    process.exit(1);
  }

  const absolutePath = resolve(process.cwd(), datasetPath);
  const raw = await readFile(absolutePath, 'utf8');
  const dataset: unknown = JSON.parse(raw);

  await importSourceVideos(db, dataset, console);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('[import-source-videos] error:', error);
    process.exit(1);
  });

import { describe, expect, it } from 'vitest';
import { researchDatabaseUrl } from '../../../../src/modules/places/research-seed.ts';

// Reruns, updates and the same-database check need Postgres: scripts/e2e-research-seed.ts.
describe('researchDatabaseUrl', () => {
  it('returns the research URL when both databases are configured', () => {
    expect(
      researchDatabaseUrl({ RESEARCH_DATABASE_URL: 'postgresql://r/a', DATABASE_URL: 'postgresql://w/b' }),
    ).toEqual({ ok: true, value: 'postgresql://r/a' });
  });

  it.each([
    [{ DATABASE_URL: 'postgresql://w/b' }, 'RESEARCH_DATABASE_URL is not set'],
    [
      { RESEARCH_DATABASE_URL: '', DATABASE_URL: 'postgresql://w/b' },
      'RESEARCH_DATABASE_URL is not set',
    ],
    [{ RESEARCH_DATABASE_URL: 'postgresql://r/a' }, 'DATABASE_URL is not set'],
  ])('names the variable that is missing from %j', (env, message) => {
    expect(researchDatabaseUrl(env)).toMatchObject({ ok: false, error: { message } });
  });
});

import { DrizzleQueryError } from 'drizzle-orm/errors';
import { describe, expect, it } from 'vitest';
import { databaseErrorMessage } from '../../../src/common/db.ts';

describe('databaseErrorMessage', () => {
  it('gives the database message, not the statement and its values', () => {
    const error = new DrizzleQueryError('insert into place', ['secret'], new Error('no such area'));

    expect(databaseErrorMessage(error)).toBe('no such area');
  });

  it('gives the code of a refused connection, which has no message', () => {
    const refused = Object.assign(new AggregateError([new Error('::1'), new Error('127.0.0.1')]), {
      code: 'ECONNREFUSED',
    });

    expect(databaseErrorMessage(refused)).toBe('ECONNREFUSED');
    expect(databaseErrorMessage(new DrizzleQueryError('select 1', [], refused))).toBe(
      'ECONNREFUSED',
    );
  });
});

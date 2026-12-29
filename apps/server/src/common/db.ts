import { DrizzleQueryError } from 'drizzle-orm/errors';

export function extractRows<T>(result: unknown): T[] {
  return ((result as { rows?: unknown[] }).rows ?? []) as T[];
}

export function pgErrorCode(error: unknown): string | undefined {
  const candidate = error as {
    code?: unknown;
    cause?: { code?: unknown };
  };
  const code = candidate?.code ?? candidate?.cause?.code;
  return typeof code === 'string' ? code : undefined;
}

export function isUniqueViolation(error: unknown): boolean {
  return pgErrorCode(error) === '23505';
}

// 23503 = foreign_key_violation (NO ACTION), 23001 = restrict_violation (RESTRICT).
const FOREIGN_KEY_VIOLATION_CODES = new Set(['23503', '23001']);

export function isForeignKeyViolation(error: unknown): boolean {
  const code = pgErrorCode(error);
  return code !== undefined && FOREIGN_KEY_VIOLATION_CODES.has(code);
}

// Drizzle's own message repeats the whole statement and its values; the cause says what went wrong.
export function databaseErrorMessage(error: unknown): string {
  const cause = error instanceof DrizzleQueryError ? (error.cause ?? error) : error;
  // A refused connection is an AggregateError with a code but no message.
  return (cause instanceof Error && cause.message) || pgErrorCode(cause) || 'Unknown database error';
}

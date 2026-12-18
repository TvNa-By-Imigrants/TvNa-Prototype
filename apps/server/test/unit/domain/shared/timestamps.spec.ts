import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  parseDbTimestamp,
  toIso,
} from '../../../../src/domain/shared/timestamps.ts';

const originalTz = process.env.TZ;

beforeAll(() => {
  process.env.TZ = 'Asia/Phnom_Penh';
});

afterAll(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

describe('parseDbTimestamp', () => {
  it.each([
    ['2026-12-18 09:15:13.808', '2026-12-18T09:15:13.808Z'],
    ['2026-12-18 09:15:13.808123', '2026-12-18T09:15:13.808Z'],
    ['2026-12-18 09:15:13', '2026-12-18T09:15:13.000Z'],
    ['2026-12-18T09:15:13.808', '2026-12-18T09:15:13.808Z'],
  ])('treats zone-less %s as UTC', (input, expected) => {
    expect(toIso(input)).toBe(expected);
  });

  it.each([
    ['2026-12-18T09:15:13.808Z', '2026-12-18T09:15:13.808Z'],
    ['2026-12-18T16:15:13.808+07:00', '2026-12-18T09:15:13.808Z'],
    ['2026-12-18 16:15:13.808+07', '2026-12-18T09:15:13.808Z'],
    ['2026-12-18T04:15:13.808-05:00', '2026-12-18T09:15:13.808Z'],
  ])('honours the zone in %s', (input, expected) => {
    expect(toIso(input)).toBe(expected);
  });

  it('returns a Date unchanged', () => {
    const date = new Date('2026-12-18T09:15:13.808Z');

    expect(parseDbTimestamp(date)).toBe(date);
    expect(toIso(date)).toBe('2026-12-18T09:15:13.808Z');
  });
});

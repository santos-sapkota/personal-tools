import { expect, it } from 'vitest';
import {
  addNepaliMonths,
  daysInNepaliMonth,
  formatNepaliMonth,
  toNepaliMonth,
} from './nepaliDates';

it('finds the Nepali month of a day', () => {
  expect(toNepaliMonth('2026-04-13')).toBe('2082-12');
  expect(toNepaliMonth('2026-04-14')).toBe('2083-01');
  expect(toNepaliMonth('2026-12-15')).toBe('2083-08');
  expect(toNepaliMonth('2026-12-16')).toBe('2083-09');
  expect(toNepaliMonth('2025-04-13')).toBe('2081-12');
});

it('steps over the end of a year', () => {
  expect(addNepaliMonths('2083-12', 1)).toBe('2084-01');
  expect(addNepaliMonths('2083-01', -1)).toBe('2082-12');
});

it('knows month lengths and names', () => {
  expect(daysInNepaliMonth('2083-03')).toBe(32);
  expect(formatNepaliMonth('2083-09')).toBe('Poush 2083');
});

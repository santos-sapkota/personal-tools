import { toDate, today, type Day } from './dates';

/** A month of the Nepali calendar (Bikram Sambat), such as "2083-09" for Poush 2083. */
export type NepaliMonth = string;

const MONTH_NAMES = [
  'Baisakh',
  'Jestha',
  'Ashad',
  'Shrawan',
  'Bhadra',
  'Ashoj',
  'Kartik',
  'Mangshir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
];

/** Month names with their numbers, for choosing from a list. */
export const NEPALI_MONTHS = MONTH_NAMES.map((name, index) => ({ number: index + 1, name }));

/** The first day in the table below: 1 Baisakh 2082. */
const TABLE_START: Day = '2025-04-14';
const FIRST_YEAR = 2082;

/** Days in each month. There is no formula for these, so each year has to be listed. */
const MONTH_LENGTHS = [
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 2082
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 2083
  [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30], // 2084
  [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30], // 2085
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 2086
  [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30], // 2087
  [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30], // 2088
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 2089
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 2090
];
/** Used outside the table. It can be a day out, so add new years above when they are published. */
const USUAL_LENGTHS = MONTH_LENGTHS[1];

const toMonth = (year: number, month: number): NepaliMonth =>
  `${year}-${String(month).padStart(2, '0')}`;
const parts = (month: NepaliMonth) => month.split('-').map(Number) as [number, number];

/** The month's number, from 1 for Baisakh to 12 for Chaitra. */
export const nepaliMonthNumber = (month: NepaliMonth): number => parts(month)[1];

export function daysInNepaliMonth(month: NepaliMonth): number {
  const [year, number] = parts(month);
  return (MONTH_LENGTHS[year - FIRST_YEAR] ?? USUAL_LENGTHS)[number - 1];
}

export function addNepaliMonths(month: NepaliMonth, count: number): NepaliMonth {
  const [year, number] = parts(month);
  const index = year * 12 + number - 1 + count;
  return toMonth(Math.floor(index / 12), (index % 12) + 1);
}

/** The Nepali month a day falls in. */
export function toNepaliMonth(day: Day): NepaliMonth {
  // Rounded, because a day is an hour longer or shorter where clocks change.
  let daysLeft = Math.round((toDate(day).getTime() - toDate(TABLE_START).getTime()) / 86_400_000);
  let month = toMonth(FIRST_YEAR, 1);
  while (daysLeft < 0) {
    month = addNepaliMonths(month, -1);
    daysLeft += daysInNepaliMonth(month);
  }
  while (daysLeft >= daysInNepaliMonth(month)) {
    daysLeft -= daysInNepaliMonth(month);
    month = addNepaliMonths(month, 1);
  }
  return month;
}

/** "Poush" */
export const nepaliMonthName = (month: NepaliMonth) => MONTH_NAMES[nepaliMonthNumber(month) - 1];
/** "Poush 2083" */
export const formatNepaliMonth = (month: NepaliMonth) =>
  `${nepaliMonthName(month)} ${parts(month)[0]}`;

export const thisNepaliMonth = (): NepaliMonth => toNepaliMonth(today());

/** "Poush, Magh, Falgun", from month numbers. */
export const nepaliMonthsText = (numbers: number[]) =>
  numbers.map((number) => MONTH_NAMES[number - 1]).join(', ');

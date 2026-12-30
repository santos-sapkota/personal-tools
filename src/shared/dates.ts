/** Days are stored as "2027-01-05" and months as "2027-01", always in local time. */
export type Day = string;
export type Month = string;

const twoDigits = (n: number) => String(n).padStart(2, '0');

export const toDay = (date: Date): Day =>
  `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

export const today = (): Day => toDay(new Date());
export const thisMonth = (): Month => today().slice(0, 7);
export const thisYear = (): number => new Date().getFullYear();
export const monthOf = (day: Day): Month => day.slice(0, 7);

/** Reads a day or a month as a local date. A month becomes its first day. */
export function toDate(value: Day | Month): Date {
  const [year, month, day = 1] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addMonths(month: Month, count: number): Month {
  const date = toDate(month);
  date.setMonth(date.getMonth() + count);
  return toDay(date).slice(0, 7);
}

const format = (value: Day | Month, options: Intl.DateTimeFormatOptions) =>
  toDate(value).toLocaleDateString('en-GB', options);

export const formatDay = (day: Day) =>
  format(day, { day: 'numeric', month: 'short', year: 'numeric' });
export const formatShortDay = (day: Day) => format(day, { day: 'numeric', month: 'short' });
export const formatLongDay = (day: Day) =>
  format(day, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
export const formatMonth = (month: Month) => format(month, { month: 'long', year: 'numeric' });
export const formatShortMonth = (month: Month) => format(month, { month: 'short' });

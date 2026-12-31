/** Rounds to two decimals, so adding many amounts never leaves stray fractions. */
export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export const sum = (numbers: Iterable<number>): number => {
  let total = 0;
  for (const n of numbers) total += n;
  return total;
};

/** "1 bill" or "3 bills" */
export const countOf = (count: number, thing: string) =>
  `${count} ${thing}${count === 1 ? '' : 's'}`;

/** Adds to a running total kept in a map, starting from zero. */
export function addTo<Key>(totals: Map<Key, number>, key: Key, amount: number): void {
  totals.set(key, round2((totals.get(key) ?? 0) + amount));
}

/** Reads what someone typed, such as "1,20,000.50". Gives null if it isn't a plain number. */
export function parseAmount(text: string): number | null {
  const compact = text.replace(/[,\s]/g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(compact) ? round2(Number(compact)) : null;
}

const SYMBOLS: Record<string, string> = { NPR: 'Rs ', INR: '₹', USD: '$', EUR: '€', GBP: '£' };

/** "Rs 1,20,000.50". Rupees use lakh grouping and decimals show only when there are any. */
export function formatMoney(amount: number, currency: string): string {
  const rounded = round2(amount);
  const size = Math.abs(rounded);
  const usesLakhs = currency === 'NPR' || currency === 'INR';
  const digits = size.toLocaleString(usesLakhs ? 'en-IN' : 'en-US', {
    minimumFractionDigits: size % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return (rounded < 0 ? '−' : '') + (SYMBOLS[currency] ?? currency + ' ') + digits;
}

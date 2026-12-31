import { expect, it } from 'vitest';
import { countNews } from '../../../shared/sync/merge';
import type { Item } from './items';
import { mergeItems } from './merge';

const item = (key: string, value: unknown, changedAt: number) =>
  ({ key, value, changedAt }) as Item;
const setOf = (...items: Item[]) => new Map(items.map((one) => [one.key, one]));
const bank = { id: 'bank', name: 'Bank' };
const lunch = { id: 'lunch', type: 'expense', accountId: 'bank', amount: 5 };

it('keeps what only one device has, and the later change of what both have', () => {
  const phone = setOf(item('entry:a', { note: 'old' }, 1), item('entry:b', {}, 2));
  const computer = setOf(item('entry:a', { note: 'new' }, 3), item('entry:c', {}, 2));
  const merged = mergeItems(phone, computer);
  expect([...merged.keys()].sort()).toEqual(['entry:a', 'entry:b', 'entry:c']);
  expect(merged.get('entry:a')?.value).toEqual({ note: 'new' });
  expect(countNews(merged, phone)).toBe(2);
});

it('gives the same result whichever device merges', () => {
  const phone = setOf(item('entry:a', { note: 'x' }, 1), item('entry:b', null, 5));
  const computer = setOf(item('entry:a', { note: 'y' }, 1), item('entry:b', {}, 4));
  const merged = mergeItems(phone, computer);
  expect(new Map([...mergeItems(computer, phone)].sort())).toEqual(new Map([...merged].sort()));
  expect(merged.get('entry:b')?.value).toBeNull();
  expect(countNews(mergeItems(merged, computer), merged)).toBe(0);
});

it('brings back a deleted account that the other device used', () => {
  const phone = setOf(item('account:bank', bank, 1), item('entry:lunch', lunch, 9));
  const computer = setOf(item('account:bank', null, 5));
  for (const merged of [mergeItems(phone, computer), mergeItems(computer, phone)]) {
    expect(merged.get('account:bank')).toEqual(item('account:bank', bank, 6));
  }
});

it('leaves a deleted account deleted when nothing uses it', () => {
  const phone = setOf(item('account:bank', bank, 1), item('entry:lunch', null, 9));
  expect(mergeItems(phone, setOf(item('account:bank', null, 5))).get('account:bank')?.value).toBe(
    null,
  );
});

import { describe, expect, it } from 'vitest';
import { formatMoney, parseAmount } from '../../../shared/numbers';
import { moneyData } from '../rules/testData';
import { readBackup, writeBackup } from './backup';
import { toCsv } from './csv';
import { exampleItems } from './exampleData';

describe('backup', () => {
  const items = exampleItems();
  const text = writeBackup(items.values());

  it('comes back exactly as it was saved', () => {
    expect(readBackup(text).items).toEqual(items);
  });

  it.each([
    ['another app', (file: any) => (file.app = 'other')],
    ['an amount that is text', (file: any) => (findEntry(file).value.amount = '5')],
    ['an unknown entry type', (file: any) => (findEntry(file).value.type = 'gift')],
    ['a missing account', (file: any) => (file.items = without(file, 'account:main-bank'))],
    ['an unknown setting', (file: any) => file.items.push(item('setting:evil', 1))],
    ['a key with code in it', (file: any) => file.items.push(item('account:"><img>', null))],
  ])('is refused when it has %s', (_problem, damage) => {
    const file = JSON.parse(text);
    damage(file);
    expect(() => readBackup(JSON.stringify(file))).toThrow('nothing was changed');
  });

  it('still opens files from the first version', () => {
    const old = {
      app: 'money-manager',
      v: 1,
      saved: '2026-12-30T00:00:00Z',
      records: [
        { k: 's:base', v: 'NPR', u: 1 },
        { k: 'a:b', v: { name: 'Bank', type: 'bank', cur: 'NPR', open: 100, n: 1 }, u: 2 },
        {
          k: 't:x',
          v: {
            type: 'hold',
            amt: 50,
            acc: 'b',
            cur: 'NPR',
            date: '2026-12-30',
            ts: 3,
            person: 'Mum',
            topic: 'Rent',
          },
          u: 3,
        },
        { k: 't:gone', v: null, u: 4 },
      ],
    };
    const { items } = readBackup(JSON.stringify(old));
    expect(items.get('account:b')?.value).toMatchObject({ kind: 'bank', openingBalance: 100 });
    expect(items.get('entry:x')?.value).toMatchObject({ type: 'held', amount: 50, person: 'Mum' });
    expect(items.get('entry:gone')?.value).toBeNull();
  });

  const findEntry = (file: any) => file.items.find((item: any) => item.key.startsWith('entry:'));
  const without = (file: any, key: string) => file.items.filter((item: any) => item.key !== key);
  const item = (key: string, value: unknown) => ({ key, value, changedAt: 1 });
});

describe('Excel export', () => {
  it('stops notes from running as formulas', () => {
    const csv = toCsv(moneyData({ type: 'expense', amount: 5, note: '=HYPERLINK("x")' }));
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe('amounts', () => {
  it('are read and written the Nepali way', () => {
    expect(parseAmount('1,20,000.50')).toBe(120000.5);
    expect(parseAmount('12abc')).toBeNull();
    expect(formatMoney(120000.5, 'NPR')).toBe('Rs 1,20,000.50');
    expect(formatMoney(-5, 'USD')).toBe('−$5');
  });
});

import type { Account, Entry, MoneyData } from '../model/types';

/** A small set of accounts for the tests, each starting at zero except the bank. */
const account = (id: string, kind: Account['kind'], openingBalance = 0): Account => ({
  id,
  name: id,
  kind,
  openingBalance,
  currency: kind === 'dollar' ? 'USD' : 'NPR',
  limit: null,
  dueDay: null,
  hidden: false,
  order: 0,
});

/** Fills in the parts of an entry a test doesn't care about. */
export type TestEntry = Partial<Entry> & Pick<Entry, 'type' | 'amount'>;

let count = 0;
export const entry = (fields: TestEntry): Entry =>
  ({
    id: `entry-${++count}`,
    date: '2027-01-05',
    createdAt: count,
    currency: 'NPR',
    dollarRate: null,
    note: '',
    accountId: 'bank',
    topic: 'General',
    ...(fields.type === 'expense' && { category: 'Food', forWhom: 'Me' }),
    ...fields,
  }) as Entry;

/** Money data with these entries, given oldest first. */
export const moneyData = (...entries: TestEntry[]): MoneyData => ({
  settings: {
    mainCurrency: 'NPR',
    dollarRate: 150,
    family: ['Mum', 'Dad', 'Partner'],
    together: 'Partner',
    providedBefore: {},
    budgets: [],
  },
  accounts: [
    account('bank', 'bank', 100000),
    account('card', 'credit'),
    account('dollars', 'dollar'),
    account('savings', 'savings'),
    account('shares', 'shares'),
  ],
  entries: entries.map(entry).reverse(),
});

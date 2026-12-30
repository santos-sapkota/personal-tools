import { toDay } from '../../../shared/dates';
import type { Account, AccountKind, Entry } from '../model/types';
import { accountChange, entryChange, settingChanges, type Item } from './items';

const DOLLAR_RATE = 150;

/** An entry without the parts that are the same for all of them. */
type Sketch = Entry extends infer E
  ? E extends Entry
    ? Omit<E, 'id' | 'date' | 'createdAt' | 'currency' | 'dollarRate' | 'note'> & { note?: string }
    : never
  : never;

/** Made-up records for trying the app, dated back from today. */
export function exampleItems(): Map<string, Item> {
  const now = new Date();
  const entries: Entry[] = [];

  const addOn = (date: Date, sketch: Sketch) => {
    if (date > now) return;
    const isDollar = 'accountId' in sketch && sketch.accountId === 'dollar-card';
    entries.push({
      note: '',
      ...sketch,
      id: `example-${entries.length}`,
      date: toDay(date),
      createdAt: date.getTime() + entries.length,
      currency: isDollar ? 'USD' : 'NPR',
      dollarRate: isDollar ? DOLLAR_RATE : null,
    } as Entry);
  };
  const daysAgo = (days: number, sketch: Sketch) =>
    addOn(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days), sketch);

  for (let monthsAgo = 5; monthsAgo >= 0; monthsAgo--) {
    addUsualMonth(monthsAgo, (day, sketch) =>
      addOn(new Date(now.getFullYear(), now.getMonth() - monthsAgo, day), sketch),
    );
  }
  addSpecialEntries(daysAgo);

  const settings = settingChanges({
    mainCurrency: 'NPR',
    dollarRate: DOLLAR_RATE,
    family: ['Partner', 'Mum', 'Dad', 'Aunt', 'Niece'],
    together: 'Partner',
    providedBefore: { Partner: 412000, Mum: 36500, Dad: 380000, Aunt: 215000, Niece: 9400 },
    budgets: [
      { category: 'Food', amount: 14000 },
      { category: 'Transport', amount: 5000 },
      { category: 'Shopping', amount: 8000 },
    ],
  });
  const changes = [...settings, ...ACCOUNTS.map(accountChange), ...entries.map(entryChange)];
  return new Map(changes.map((change, index) => [change.key, { ...change, changedAt: index + 1 }]));
}

const account = (
  id: string,
  name: string,
  kind: AccountKind,
  openingBalance: number,
  more: Partial<Account> = {},
): Account => ({
  id,
  name,
  kind,
  openingBalance,
  currency: 'NPR',
  limit: null,
  dueDay: null,
  hidden: false,
  order: 0,
  ...more,
});

const ACCOUNTS = [
  account('cash', 'Cash', 'cash', 6500),
  account('main-bank', 'Main bank', 'bank', 148000),
  account('salary-bank', 'Salary bank', 'bank', 212000),
  account('phone-wallet', 'Phone wallet', 'wallet', 3200),
  account('credit-card', 'Credit card', 'credit', -9400, { limit: 150000, dueDay: 29 }),
  account('dollar-card', 'Dollar card', 'dollar', 45, { currency: 'USD', limit: 500 }),
  account('travel-savings', 'Travel savings', 'savings', 60000),
  account('shares', 'Shares', 'shares', 85000),
].map((item, order) => ({ ...item, order }));

/* ----- Short ways to write each kind of entry ----- */

const spend = (
  amount: number,
  accountId: string,
  category: string,
  note = '',
  forWhom = 'Me',
  project?: string,
): Sketch => ({
  type: 'expense',
  amount,
  accountId,
  category,
  note,
  forWhom,
  ...(project && { project }),
});

const move = (
  amount: number,
  accountId: string,
  toAccountId: string,
  note = '',
  fee: number | null = null,
  amountReceived = amount,
): Sketch => ({ type: 'transfer', amount, accountId, toAccountId, note, fee, amountReceived });

const loan = (
  type: 'lent' | 'borrowed' | 'held',
  amount: number,
  person: string,
  topic: string,
  accountId: string,
  note = '',
): Sketch => ({ type, amount, person, topic, accountId, note });

const payBack = (amount: number, person: string, topic: string, accountId: string): Sketch => ({
  type: 'repayment',
  direction: 'out',
  amount,
  person,
  topic,
  accountId,
  debtCurrency: 'NPR',
  debtAmount: amount,
});

function addUsualMonth(monthsAgo: number, on: (day: number, sketch: Sketch) => void) {
  on(1, {
    type: 'income',
    amount: 96000 + monthsAgo * 500,
    accountId: 'salary-bank',
    category: 'Salary',
  });
  on(2, move(40000, 'salary-bank', 'main-bank', 'Monthly spending', 10));
  on(2, spend(18000, 'main-bank', 'Home and bills', 'Room rent'));
  on(3, move(5000, 'main-bank', 'phone-wallet'));
  on(3, move(10000, 'salary-bank', 'travel-savings'));
  on(4, spend(4200 + monthsAgo * 130, 'credit-card', 'Groceries'));
  on(5, spend(1500, 'main-bank', 'Home and bills', 'Internet'));
  on(6, spend(780, 'phone-wallet', 'Transport', 'Taxi'));
  on(7, spend(10000, 'salary-bank', 'Pocket money', '', 'Partner'));
  on(8, spend(2350 + monthsAgo * 90, 'credit-card', 'Food', 'Eating out'));
  on(9, move(4000, 'main-bank', 'cash', 'ATM'));
  on(10, spend(1100 + monthsAgo * 60, 'phone-wallet', 'Food', 'Dinner out', 'Together'));
  on(11, spend(650, 'cash', 'Food', 'Lunch'));
  on(12, loan('held', 52000, 'Mum', 'Rent', 'main-bank', 'House rent received'));
  on(13, spend(5200 - monthsAgo * 300, 'credit-card', 'Shopping', 'Clothing'));
  on(15, spend(20, 'dollar-card', 'Phone and subscriptions', 'Software'));
  if (monthsAgo > 0) on(16, payBack(52000, 'Mum', 'Rent', 'main-bank'));
  on(17, spend(900, 'cash', 'Transport', 'Fuel'));
  on(18, spend(1600 + monthsAgo * 250, 'main-bank', 'Health', 'Medicine', 'Aunt'));
  on(23, move(9000, 'main-bank', 'credit-card', 'Card bill'));
}

function addSpecialEntries(ago: (days: number, sketch: Sketch) => void) {
  ago(170, {
    type: 'oldBalance',
    direction: 'in',
    reason: 'old',
    amount: 17500,
    person: 'Prakash',
    topic: 'General',
    note: 'From before this app',
  });
  ago(150, move(30000, 'main-bank', 'dollar-card', 'Card load', 250, 200));
  ago(120, loan('borrowed', 250000, 'Mira Aunty', 'Dhukuti', 'main-bank', 'First round'));
  ago(118, move(200000, 'main-bank', 'shares', 'For shares'));
  ago(95, spend(42000, 'salary-bank', 'Education', 'College fee', 'Partner'));
  ago(85, payBack(60000, 'Mira Aunty', 'Dhukuti', 'salary-bank'));
  ago(66, loan('lent', 4650, 'Suman', 'Flights', 'credit-card', 'Flight ticket'));
  ago(60, { type: 'given', amount: 30000, person: 'Dad', accountId: 'salary-bank' });
  ago(50, loan('borrowed', 12000, 'Nisha', 'General', 'cash'));
  ago(47, spend(3200, 'main-bank', 'Transport', 'Bus tickets', 'Together', 'Lake trip'));
  ago(46, spend(7600, 'main-bank', 'Stay', 'Two nights', 'Together', 'Lake trip'));
  ago(46, spend(2450, 'main-bank', 'Food', 'Dinner by the lake', 'Together', 'Lake trip'));
  ago(45, spend(1800, 'main-bank', 'Transport', 'Taxi', 'Together', 'Lake trip'));
  ago(30, {
    type: 'oldBalance',
    direction: 'in',
    reason: 'closed',
    amount: 2000,
    person: 'Nisha',
    topic: 'General',
  });
  ago(29, payBack(10000, 'Nisha', 'General', 'main-bank'));
  ago(24, loan('lent', 85000, 'Mira Aunty', 'Bike', 'salary-bank', 'Bike down payment'));
  ago(20, spend(14500, 'salary-bank', 'Health', 'Hospital', 'Aunt'));
  ago(14, spend(1200, 'cash', 'Gifts and festivals', 'Birthday', 'Niece'));
  ago(3, {
    type: 'sharedBill',
    paidBy: 'me',
    amount: 3600,
    accountId: 'phone-wallet',
    category: 'Food',
    topic: 'General',
    shares: [
      { person: 'Kabir', amount: 1200 },
      { person: 'Rina', amount: 1200 },
    ],
    note: 'Dinner with friends',
  });
  ago(2, {
    type: 'sharedBill',
    paidBy: 'them',
    amount: 2400,
    person: 'Rina',
    myShare: 800,
    category: 'Fun',
    topic: 'General',
    note: 'Movie night',
  });
  ago(1, spend(320, 'cash', 'Food', 'Lunch'));
  ago(0, spend(450, 'phone-wallet', 'Transport', 'Taxi'));
}

import type { Day } from '../../../shared/dates';

export type AccountKind = 'cash' | 'bank' | 'wallet' | 'savings' | 'shares' | 'credit' | 'dollar';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  currency: string;
  /** Balance before the first entry. Negative on a credit card means money is owed. */
  openingBalance: number;
  /** Credit limit, or the yearly loading limit of a dollar card. */
  limit: number | null;
  /** Day of the month a credit card bill is due. */
  dueDay: number | null;
  hidden: boolean;
  order: number;
}

/** What every entry has, whatever its type. */
interface EntryBase {
  id: string;
  date: Day;
  createdAt: number;
  amount: number;
  currency: string;
  /** One dollar in the main currency on the day of the entry. Null for main currency entries. */
  dollarRate: number | null;
  note: string;
}

export interface Expense extends EntryBase {
  type: 'expense';
  accountId: string;
  category: string;
  /** "Me", "Together" or a person's name. */
  forWhom: string;
  project?: string;
}

export interface Income extends EntryBase {
  type: 'income';
  accountId: string;
  category: string;
}

export interface Transfer extends EntryBase {
  type: 'transfer';
  accountId: string;
  toAccountId: string;
  /** Differs from the amount only when the two accounts use different currencies. */
  amountReceived: number;
  fee: number | null;
}

export interface Share {
  person: string;
  amount: number;
}

/** A bill I paid that others owe me part of. */
export interface BillIPaid extends EntryBase {
  type: 'sharedBill';
  paidBy: 'me';
  accountId: string;
  category: string;
  topic: string;
  shares: Share[];
  project?: string;
}

/** A bill someone else paid that I owe part of. No account of mine changes. */
export interface BillTheyPaid extends EntryBase {
  type: 'sharedBill';
  paidBy: 'them';
  person: string;
  category: string;
  topic: string;
  myShare: number;
  project?: string;
}

/** Lent: they owe me. Borrowed: I owe them. Held: their money, waiting in my account. */
export interface Loan extends EntryBase {
  type: 'lent' | 'borrowed' | 'held';
  person: string;
  topic: string;
  accountId: string;
}

export interface Repayment extends EntryBase {
  type: 'repayment';
  person: string;
  topic: string;
  accountId: string;
  /** "in" when they pay me back, "out" when I pay them back. */
  direction: 'in' | 'out';
  debtCurrency: string;
  debtAmount: number;
}

/** Money given for good. Shown apart from spending. */
export interface Gift extends EntryBase {
  type: 'given';
  person: string;
  accountId: string;
  project?: string;
}

/** Changes what someone owes without moving any money. */
export interface OldBalance extends EntryBase {
  type: 'oldBalance';
  person: string;
  topic: string;
  /** "in" when they owe me more, "out" when I owe them more. */
  direction: 'in' | 'out';
  /** "old" for a debt from before the app, "closed" for one ended without paying. */
  reason: 'old' | 'closed';
}

export type Entry =
  Expense | Income | Transfer | BillIPaid | BillTheyPaid | Loan | Repayment | Gift | OldBalance;
export type EntryType = Entry['type'];

export interface Budget {
  category: string;
  amount: number;
}

export interface Settings {
  mainCurrency: string;
  /** Today's price of one dollar in the main currency. */
  dollarRate: number | null;
  family: string[];
  /** The person "Together" means me and. */
  together: string | null;
  /** What each family member had been given before this app, by name. */
  providedBefore: Record<string, number>;
  budgets: Budget[];
}

/** Everything the money tool knows. Entries run from newest to oldest. */
export interface MoneyData {
  settings: Settings;
  accounts: Account[];
  entries: Entry[];
}

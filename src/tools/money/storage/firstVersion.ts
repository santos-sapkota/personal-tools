import { GENERAL_TOPIC, ME } from '../model/choices';
import type { Account, Budget, Entry, EntryType, Settings } from '../model/types';
import type { Item } from './items';

/**
 * The app's first version (30 December 2026) saved records under short names.
 * This turns them into today's items. It can go once no device or backup uses them.
 */
export interface FirstVersionRecord {
  k: string;
  v: unknown;
  u: number;
}

interface OldAccount {
  name: string;
  type: Account['kind'];
  cur: string;
  open: number;
  limit?: number | null;
  due?: number | null;
  hidden?: boolean;
  n?: number;
}

interface OldEntry {
  type: string;
  amt: number;
  acc: string;
  cur: string;
  date: string;
  ts: number;
  rate?: number | null;
  note?: string;
  cat: string;
  fw?: string;
  project?: string | null;
  topic?: string | null;
  person: string;
  to: string;
  toAmt: number;
  fee?: number | null;
  paidBy?: string;
  mine: number;
  shares: { p: string; amt: number }[];
  dir: 'in' | 'out';
  dCur: string;
  dAmt: number;
  reason?: string;
}

const ENTRY_TYPES: Record<string, EntryType> = {
  expense: 'expense',
  income: 'income',
  transfer: 'transfer',
  split: 'sharedBill',
  lend: 'lent',
  borrow: 'borrowed',
  hold: 'held',
  repay: 'repayment',
  give: 'given',
  adjust: 'oldBalance',
};

const SETTING_NAMES: Record<string, keyof Settings> = {
  base: 'mainCurrency',
  rate: 'dollarRate',
  family: 'family',
  together: 'together',
  before: 'providedBefore',
  budgets: 'budgets',
};

export function upgradeItem({ k, v, u }: FirstVersionRecord): Item {
  const id = k.slice(2);
  switch (k[0]) {
    case 'a':
      return {
        key: `account:${id}`,
        value: v === null ? null : upgradeAccount(id, v as OldAccount),
        changedAt: u,
      };
    case 't':
      return {
        key: `entry:${id}`,
        value: v === null ? null : upgradeEntry(id, v as OldEntry),
        changedAt: u,
      };
    default:
      return {
        key: `setting:${SETTING_NAMES[id]}`,
        value:
          id === 'budgets' && v
            ? upgradeBudgets(v as { c: string; a: number }[])
            : (v as Item['value']),
        changedAt: u,
      };
  }
}

const upgradeBudgets = (budgets: { c: string; a: number }[]): Budget[] =>
  budgets.map(({ c, a }) => ({ category: c, amount: a }));

function upgradeAccount(id: string, old: OldAccount): Account {
  return {
    id,
    name: old.name,
    kind: old.type,
    currency: old.cur,
    openingBalance: old.open,
    limit: old.limit ?? null,
    dueDay: old.due ?? null,
    hidden: old.hidden ?? false,
    order: old.n ?? 0,
  };
}

function upgradeEntry(id: string, old: OldEntry): Entry {
  const base = {
    id,
    date: old.date,
    createdAt: old.ts,
    amount: old.amt,
    currency: old.cur,
    dollarRate: old.rate ?? null,
    note: old.note ?? '',
  };
  const accountId = old.acc;
  const { person } = old;
  const topic = old.topic ?? GENERAL_TOPIC;
  const project = old.project ? { project: old.project } : {};
  const type = ENTRY_TYPES[old.type];

  switch (type) {
    case 'expense':
      return { ...base, type, accountId, category: old.cat, forWhom: old.fw ?? ME, ...project };
    case 'income':
      return { ...base, type, accountId, category: old.cat };
    case 'transfer':
      return {
        ...base,
        type,
        accountId,
        toAccountId: old.to,
        amountReceived: old.toAmt,
        fee: old.fee ?? null,
      };
    case 'sharedBill': {
      const bill = { ...base, type, category: old.cat, topic, ...project };
      if (old.paidBy === 'them') return { ...bill, paidBy: 'them', person, myShare: old.mine };
      const shares = old.shares.map(({ p, amt }) => ({ person: p, amount: amt }));
      return { ...bill, paidBy: 'me', accountId, shares };
    }
    case 'lent':
    case 'borrowed':
    case 'held':
      return { ...base, type, person, topic, accountId };
    case 'repayment':
      return {
        ...base,
        type,
        person,
        topic,
        accountId,
        direction: old.dir,
        debtCurrency: old.dCur,
        debtAmount: old.dAmt,
      };
    case 'given':
      return { ...base, type, person, accountId, ...project };
    case 'oldBalance':
      return {
        ...base,
        type,
        person,
        topic,
        direction: old.dir,
        reason: old.reason === 'close' ? 'closed' : 'old',
      };
    default:
      throw new Error(`Unknown entry type: ${old.type}`);
  }
}

import { ACCOUNT_KIND_NAMES } from '../model/choices';
import type { Account, Entry, Settings } from '../model/types';
import { upgradeItem, type FirstVersionRecord } from './firstVersion';
import { toMoneyData, type Item } from './items';

const APP = 'money-manager';

export interface Backup {
  items: Map<string, Item>;
  savedAt: Date | null;
  /** Only in the file used for syncing. */
  recordsId?: string;
  isExample?: boolean;
}

type SyncDetails = Pick<Backup, 'recordsId' | 'isExample'>;

export const writeBackup = (items: Iterable<Item>, details: SyncDetails = {}): string =>
  JSON.stringify({
    app: APP,
    version: 2,
    savedAt: new Date().toISOString(),
    ...details,
    items: [...items],
  });

/** Reads a backup as plain data. If any part looks wrong, the whole file is refused. */
export function readBackup(text: string): Backup {
  try {
    const file = JSON.parse(text);
    const items = itemsOf(file);
    if (!items.every(isItem) || !linksAreComplete(items)) throw new Error('Damaged backup');
    const savedAt = new Date(file.savedAt ?? file.saved);
    return {
      items: new Map(items.map((item) => [item.key, item])),
      savedAt: Number.isNaN(savedAt.getTime()) ? null : savedAt,
      recordsId: isName(file.recordsId) ? file.recordsId : undefined,
      isExample: file.isExample === true,
    };
  } catch {
    throw new Error('That isn’t a complete Money manager backup, so nothing was changed.');
  }
}

function itemsOf(file: Record<string, unknown>): Item[] {
  if (file.app === APP && file.version === 2) return file.items as Item[];
  if (file.app === APP && file.v === 1) {
    return (file.records as FirstVersionRecord[]).map(upgradeItem);
  }
  throw new Error('Not a backup');
}

/* ----- Checks for each part of the file ----- */

type Fields = Record<string, unknown>;
const isNumber = (value: unknown): value is number => Number.isFinite(value);
const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 300;
const isName = (value: unknown): value is string => isText(value) && value.length > 0;
const isCurrency = (value: unknown) => isText(value) && /^[A-Z]{3}$/.test(value);
const isDay = (value: unknown) =>
  isText(value) && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value);
const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isListOf = (value: unknown, check: (item: unknown) => boolean) =>
  Array.isArray(value) && value.every(check);
const isMissingOr = (value: unknown, check: (value: unknown) => boolean) =>
  value === null || value === undefined || check(value);
const isDirection = (value: unknown) => value === 'in' || value === 'out';

function isItem(item: Item): boolean {
  if (!isObject(item) || !isText(item.key) || !isNumber(item.changedAt)) return false;
  const [, type, id] = item.key.match(/^(account|entry|setting):([\w-]{1,60})$/) ?? [];
  if (!type) return false;
  if (type === 'setting') return isSetting(id, item.value);
  const value: unknown = item.value;
  if (value === null) return true;
  if (!isObject(value) || value.id !== id) return false;
  return type === 'account' ? isAccount(value) : isEntry(value);
}

const isAccount = (account: Fields) =>
  Object.hasOwn(ACCOUNT_KIND_NAMES, String(account.kind)) &&
  isName(account.name) &&
  isCurrency(account.currency) &&
  isNumber(account.openingBalance) &&
  isMissingOr(account.limit, isNumber) &&
  isMissingOr(account.dueDay, isNumber) &&
  isNumber(account.order);

function isEntry(entry: Fields): boolean {
  const hasBase =
    isDay(entry.date) &&
    isNumber(entry.createdAt) &&
    isNumber(entry.amount) &&
    entry.amount > 0 &&
    isCurrency(entry.currency) &&
    isMissingOr(entry.dollarRate, isNumber) &&
    isText(entry.note) &&
    isMissingOr(entry.project, isText);
  const hasPerson = isName(entry.person);
  const hasTopic = isName(entry.topic);

  if (!hasBase) return false;
  switch (entry.type as Entry['type']) {
    case 'expense':
      return isName(entry.category) && isName(entry.forWhom);
    case 'income':
      return isName(entry.category);
    case 'transfer':
      return isNumber(entry.amountReceived) && isMissingOr(entry.fee, isNumber);
    case 'sharedBill':
      if (!isName(entry.category) || !hasTopic) return false;
      return entry.paidBy === 'them'
        ? hasPerson && isNumber(entry.myShare)
        : entry.paidBy === 'me' && isListOf(entry.shares, isShare);
    case 'lent':
    case 'borrowed':
    case 'held':
      return hasPerson && hasTopic;
    case 'repayment':
      return (
        hasPerson &&
        hasTopic &&
        isDirection(entry.direction) &&
        isCurrency(entry.debtCurrency) &&
        isNumber(entry.debtAmount)
      );
    case 'given':
      return hasPerson;
    case 'oldBalance':
      return hasPerson && hasTopic && isDirection(entry.direction);
    default:
      return false;
  }
}

const isShare = (share: unknown) =>
  isObject(share) && isName(share.person) && isNumber(share.amount);

function isSetting(name: string, value: unknown): boolean {
  switch (name as keyof Settings) {
    case 'mainCurrency':
      return isCurrency(value);
    case 'dollarRate':
      return isMissingOr(value, isNumber);
    case 'family':
      return isListOf(value, isName);
    case 'together':
      return isMissingOr(value, isText);
    case 'providedBefore':
      return isObject(value) && Object.values(value).every(isNumber);
    case 'budgets':
      return isListOf(
        value,
        (budget) => isObject(budget) && isName(budget.category) && isNumber(budget.amount),
      );
    default:
      return false;
  }
}

/** Every entry must use accounts that are in the file too. */
function linksAreComplete(items: Item[]): boolean {
  const { settings, accounts, entries } = toMoneyData(items, '');
  const ids = new Set(accounts.map((account: Account) => account.id));
  const needsAccount = (entry: Entry) =>
    entry.type !== 'oldBalance' && !(entry.type === 'sharedBill' && entry.paidBy === 'them');

  return (
    (accounts.length === 0 || settings.mainCurrency !== '') &&
    entries.every(
      (entry) =>
        (!needsAccount(entry) || ('accountId' in entry && ids.has(entry.accountId))) &&
        (entry.type !== 'transfer' || ids.has(entry.toAccountId)),
    )
  );
}

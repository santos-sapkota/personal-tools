import type { Account, Entry, MoneyData, Settings } from '../model/types';

/**
 * Everything is saved as small separate items, so that syncing two devices can later merge them
 * one by one and keep whichever changed last.
 */
export interface Item {
  /** "account:<id>", "entry:<id>" or "setting:<name>". */
  key: string;
  /** Null once deleted, so a deletion can be synced too. */
  value: Account | Entry | Settings[keyof Settings] | null;
  changedAt: number;
}

export type Change = Pick<Item, 'key' | 'value'>;

export const accountKey = (id: string) => `account:${id}`;
export const entryKey = (id: string) => `entry:${id}`;

export const accountChange = (account: Account): Change => ({
  key: accountKey(account.id),
  value: account,
});
export const entryChange = (entry: Entry): Change => ({ key: entryKey(entry.id), value: entry });
export const settingChanges = (settings: Partial<Settings>): Change[] =>
  Object.entries(settings).map(([name, value]) => ({ key: `setting:${name}`, value }));

/** Builds what the screens use from the saved items. */
export function toMoneyData(items: Iterable<Item>, defaultCurrency: string): MoneyData {
  const accounts: Account[] = [];
  const entries: Entry[] = [];
  const settings: Settings = {
    mainCurrency: defaultCurrency,
    dollarRate: null,
    family: [],
    together: null,
    providedBefore: {},
    budgets: [],
  };

  for (const { key, value } of items) {
    if (value === null) continue;
    if (key.startsWith('account:')) accounts.push(value as Account);
    else if (key.startsWith('entry:')) entries.push(value as Entry);
    else Object.assign(settings, { [key.replace('setting:', '')]: value });
  }

  accounts.sort((a, b) => a.order - b.order);
  entries.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  return { settings, accounts, entries };
}

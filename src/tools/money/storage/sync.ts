import type { SyncedTool } from '../../../shared/sync/driveSync';
import { countOf } from '../../../shared/numbers';
import { readBackup, writeBackup } from './backup';
import * as database from './database';
import { toMoneyData, type Item } from './items';
import { mergeItems } from './merge';

/** How money records sync. The steps are in shared/sync. */
export const moneySync: SyncedTool<Item['value']> = {
  id: 'money-manager',
  fileName: 'Money manager sync.json',
  database,
  writeFile: writeBackup,
  readFile: readBackup,
  merge: mergeItems,
  // Settings alone, such as the main currency, are not worth keeping.
  hasRecords: (items) =>
    [...items.values()].some(({ key, value }) => value !== null && !key.startsWith('setting:')),
  describe: (items) => {
    const { accounts, entries } = toMoneyData(items.values(), '');
    return `${countOf(accounts.length, 'account')} and ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`;
  },
  nothingYet: 'Nothing in your Drive yet. Add an account, then sync.',
};

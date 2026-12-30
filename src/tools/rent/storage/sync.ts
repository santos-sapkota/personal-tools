import type { SyncedTool } from '../../../shared/sync/driveSync';
import { newestOfEach } from '../../../shared/sync/merge';
import { countOf } from '../../../shared/numbers';
import { readBackup, writeBackup } from './backup';
import { database } from './database';
import { toRentData, type RentValue } from './items';

/** How rent records sync. The steps are in shared/sync. */
export const rentSync: SyncedTool<RentValue> = {
  id: 'rent-manager',
  fileName: 'Rent manager sync.json',
  database,
  writeFile: writeBackup,
  readFile: readBackup,
  // Floors and tenants are never deleted, so a bill can't lose the ones it belongs to.
  merge: newestOfEach,
  hasRecords: (items) => [...items.values()].some((item) => item.value !== null),
  describe: (items) => {
    const { floors, bills } = toRentData(items.values());
    return `${countOf(floors.length, 'floor')} and ${countOf(bills.length, 'bill')}`;
  },
  nothingYet: 'Nothing in your Drive yet. Add a floor, then sync.',
};

import {
  createFile,
  DriveError,
  findFile,
  readEmail,
  readFile,
  updateFile,
} from '../../../shared/google/drive';
import { newId } from '../../../shared/ids';
import { readBackup, writeBackup, type Backup } from './backup';
import * as database from './database';
import type { Saved } from './database';
import { toMoneyData, type Item } from './items';
import { countNews, mergeItems } from './merge';

/*
 * Every device syncs with one file in Drive, which has the same format as a backup.
 *
 * Each set of records has an id. When the device and Drive have the same id, their items are merged.
 * Opening a backup or starting again makes a new set. Merging that would bring old entries back, so
 * the person chooses which set to keep.
 *
 * If two devices sync at the same moment, the later upload can hide the other's changes. Nothing is
 * lost: that device still has them, and its next sync adds them again.
 */

const TOOL = 'money-manager';
const FILE_NAME = 'Money manager sync.json';

export type Keep = 'device' | 'drive';

export interface Contents {
  accounts: number;
  entries: number;
  changedAt: number;
  isExample: boolean;
}

export type SyncResult =
  | { type: 'synced'; received: number }
  /** This device now has Drive's records instead of its own. */
  | { type: 'tookDrive'; before: Saved }
  | { type: 'nothingYet' }
  | { type: 'mustChoose'; device: Contents; drive: Contents };

export async function syncWithDrive(pass: string, keep?: Keep): Promise<SyncResult> {
  const fileId = await findFile(pass, TOOL);
  const drive = fileId ? readSyncFile(await readFile(pass, fileId)) : null;
  const startedAt = Date.now();
  const saved = await database.load();
  const syncEmail = saved.device.syncEmail ?? (await readEmail(pass));

  const isSameSet = drive?.recordsId !== undefined && drive.recordsId === saved.device.recordsId;
  const isEmpty = hasNoRecords(saved);
  if (isEmpty && !drive) return { type: 'nothingYet' };

  if (drive && !isSameSet) {
    if (isEmpty || keep === 'drive') {
      await database.replaceEverything({
        items: drive.items,
        device: {
          startedAt: Date.now(),
          recordsId: drive.recordsId,
          isExample: drive.isExample,
          lastSyncedAt: timeOfSync(drive.items, startedAt),
          syncEmail,
        },
      });
      return { type: 'tookDrive', before: saved };
    }
    if (keep !== 'device') {
      return {
        type: 'mustChoose',
        device: describe(saved.items, saved.device.isExample),
        drive: describe(drive.items, drive.isExample),
      };
    }
  }

  const inDrive = isSameSet ? drive.items : new Map<string, Item>();
  const merged = mergeItems(saved.items, inDrive);
  const recordsId = saved.device.recordsId ?? newId();
  const { isExample } = saved.device;

  // Save here first. If the upload then fails, this device is still complete.
  const received = countNews(merged, saved.items);
  await database.addNewer(merged, { recordsId, syncEmail });

  if (!isSameSet || countNews(merged, inDrive) > 0) {
    const text = writeBackup(merged.values(), { recordsId, isExample });
    if (fileId) await updateFile(pass, fileId, text);
    else await createFile(pass, TOOL, FILE_NAME, text);
  }
  await database.save([], { lastSyncedAt: timeOfSync(merged, startedAt) });
  return { type: 'synced', received };
}

function readSyncFile(text: string): Backup {
  try {
    return readBackup(text);
  } catch {
    throw new DriveError(
      `“${FILE_NAME}” in your Drive is damaged, so nothing was changed. Delete it there and sync again.`,
    );
  }
}

export const hasNoRecords = ({ items }: Saved) =>
  ![...items.values()].some(({ key, value }) => value !== null && !key.startsWith('setting:'));

const newestChange = (items: Map<string, Item>) =>
  Math.max(0, ...[...items.values()].map((item) => item.changedAt));

/** Never earlier than the newest change, in case the other device's clock is ahead. */
const timeOfSync = (items: Map<string, Item>, startedAt: number) =>
  Math.max(startedAt, newestChange(items));

function describe(items: Map<string, Item>, isExample = false): Contents {
  const { accounts, entries } = toMoneyData(items.values(), '');
  return {
    accounts: accounts.length,
    entries: entries.length,
    changedAt: newestChange(items),
    isExample,
  };
}

import { createFile, DriveError, findFile, readEmail, readFile, updateFile } from '../google/drive';
import { newId } from '../ids';
import type { Change, DeviceInfo, Item, Saved } from '../storage/itemDatabase';
import { countNews } from './merge';

/*
 * Every device syncs with one file in Drive for each tool, which has the same format as a backup.
 *
 * Each set of records has an id. When the device and Drive have the same id, their items are merged.
 * Opening a backup or starting again makes a new set. Merging that would bring old entries back, so
 * the person chooses which set to keep.
 *
 * If two devices sync at the same moment, the later upload can hide the other's changes. Nothing is
 * lost: that device still has them, and its next sync adds them again.
 */

type Items<Value> = Map<string, Item<Value>>;

interface SyncFile<Value> {
  items: Items<Value>;
  recordsId?: string;
  isExample?: boolean;
}

/** Thrown when a file comes from a newer version of the app than this one. */
export class NewerFileError extends Error {
  constructor() {
    super('That was saved by a newer version of the app. Close this app fully and open it again.');
  }
}

/** What sync needs to know about a tool. */
export interface SyncedTool<Value> {
  /** Marks the tool's file in Drive. Never change it, or devices stop finding their file. */
  id: string;
  fileName: string;
  database: {
    load: () => Promise<Saved<Value>>;
    save: (changes: Change<Value>[], device: DeviceInfo) => Promise<Saved<Value>>;
    addNewer: (items: Items<Value>, device: DeviceInfo) => Promise<Saved<Value>>;
    replaceEverything: (next: Saved<Value>) => Promise<Saved<Value>>;
  };
  writeFile: (items: Iterable<Item<Value>>, details: Omit<SyncFile<Value>, 'items'>) => string;
  /** Throws if any part of the file looks wrong. */
  readFile: (text: string) => SyncFile<Value>;
  merge: (ours: Items<Value>, theirs: Items<Value>) => Items<Value>;
  /** False when there is nothing worth keeping, so Drive's records can simply take over. */
  hasRecords: (items: Items<Value>) => boolean;
  /** What a set of records holds, such as "3 floors and 5 bills". */
  describe: (items: Items<Value>) => string;
  /** Said when there is nothing to sync, here or in Drive. */
  nothingYet: string;
}

export type Keep = 'device' | 'drive';

export interface Contents {
  /** Such as "3 floors and 5 bills". */
  summary: string;
  changedAt: number;
  isExample: boolean;
}

export type SyncResult<Value> =
  | { type: 'synced'; received: number }
  /** This device now has Drive's records instead of its own. */
  | { type: 'tookDrive'; before: Saved<Value> }
  | { type: 'nothingYet' }
  | { type: 'mustChoose'; device: Contents; drive: Contents };

export async function syncWithDrive<Value>(
  tool: SyncedTool<Value>,
  pass: string,
  keep?: Keep,
): Promise<SyncResult<Value>> {
  const { database } = tool;
  const fileId = await findFile(pass, tool.id);
  const drive = fileId ? readSyncFile(tool, await readFile(pass, fileId)) : null;
  const startedAt = Date.now();
  const saved = await database.load();
  const syncEmail = saved.device.syncEmail ?? (await readEmail(pass));

  const isSameSet = drive?.recordsId !== undefined && drive.recordsId === saved.device.recordsId;
  const isEmpty = !tool.hasRecords(saved.items);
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
        device: describe(tool, saved.items, saved.device.isExample),
        drive: describe(tool, drive.items, drive.isExample),
      };
    }
  }

  const inDrive = isSameSet ? drive.items : new Map<string, Item<Value>>();
  const merged = tool.merge(saved.items, inDrive);
  const recordsId = saved.device.recordsId ?? newId();
  const { isExample } = saved.device;

  // Save here first. If the upload then fails, this device is still complete.
  const received = countNews(merged, saved.items);
  await database.addNewer(merged, { recordsId, syncEmail });

  if (!isSameSet || countNews(merged, inDrive) > 0) {
    const text = tool.writeFile(merged.values(), { recordsId, isExample });
    if (fileId) await updateFile(pass, fileId, text);
    else await createFile(pass, tool.id, tool.fileName, text);
  }
  await database.save([], { lastSyncedAt: timeOfSync(merged, startedAt) });
  return { type: 'synced', received };
}

function readSyncFile<Value>(tool: SyncedTool<Value>, text: string): SyncFile<Value> {
  try {
    return tool.readFile(text);
  } catch (problem) {
    if (problem instanceof NewerFileError) throw new DriveError(problem.message);
    throw new DriveError(
      `“${tool.fileName}” in your Drive is damaged, so nothing was changed. Delete it there and sync again.`,
    );
  }
}

const newestChange = (items: Items<unknown>) =>
  Math.max(0, ...[...items.values()].map((item) => item.changedAt));

/** Never earlier than the newest change, in case the other device's clock is ahead. */
const timeOfSync = (items: Items<unknown>, startedAt: number) =>
  Math.max(startedAt, newestChange(items));

const describe = <Value>(
  tool: SyncedTool<Value>,
  items: Items<Value>,
  isExample = false,
): Contents => ({
  summary: tool.describe(items),
  changedAt: newestChange(items),
  isExample,
});

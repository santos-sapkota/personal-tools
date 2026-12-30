import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { upgradeItem, type FirstVersionRecord } from './firstVersion';
import type { Change, Item } from './items';
import { isNewer } from './merge';

const NAME = 'personal-tools-money';

/** Facts about this device that are never part of a backup. */
export interface DeviceInfo {
  startedAt?: number;
  lastBackupAt?: number;
  isExample?: boolean;
  /** Names this set of records, so sync can tell whether another device has the same one. */
  recordsId?: string;
  lastSyncedAt?: number;
  /** The Google account to sync with. */
  syncEmail?: string;
}

interface Schema extends DBSchema {
  items: { key: string; value: Item };
  device: { key: string; value: DeviceInfo };
}

/** What is saved, mirrored in memory. The screens read this and never touch the database. */
export interface Saved {
  items: Map<string, Item>;
  device: DeviceInfo;
}

let database: IDBPDatabase<Schema> | null = null;
let saved: Saved = { items: new Map(), device: {} };

/** False when the browser refuses to store anything, as some private windows do. */
export const canSave = () => database !== null;

/** Tells other open tabs to load again after a change. */
const otherTabs = 'BroadcastChannel' in globalThis ? new BroadcastChannel(NAME) : null;
export function onChangeInOtherTab(listener: () => void): () => void {
  otherTabs?.addEventListener('message', listener);
  return () => otherTabs?.removeEventListener('message', listener);
}

async function connect(): Promise<IDBPDatabase<Schema> | null> {
  try {
    return await openDB<Schema>(NAME, 2, {
      async upgrade(db, oldVersion, _newVersion, transaction) {
        const items = db.createObjectStore('items', { keyPath: 'key' });
        const device = db.createObjectStore('device');
        if (oldVersion !== 1) return;

        // The first version used short names. Bring its records over, then remove its tables.
        const old = transaction as unknown as {
          objectStore(name: string): {
            getAll(): Promise<FirstVersionRecord[]>;
            get(key: string): Promise<unknown>;
          };
        };
        const records = await old.objectStore('records').getAll();
        for (const record of records) await items.put(upgradeItem(record));
        const local = old.objectStore('local');
        await device.put(
          {
            startedAt: (await local.get('began')) as number | undefined,
            lastBackupAt: (await local.get('backedUp')) as number | undefined,
            isExample: (await local.get('example')) as boolean | undefined,
          },
          'info',
        );
        db.deleteObjectStore('records' as never);
        db.deleteObjectStore('local' as never);
      },
      // A newer version of the app is opening in another tab, so step aside and reload.
      blocking: () => {
        database?.close();
        location.reload();
      },
    });
  } catch (error) {
    console.error('Records can’t be saved in this browser.', error);
    return null;
  }
}

export async function load(): Promise<Saved> {
  database ??= await connect();
  if (!database) return saved;
  const [items, device] = await Promise.all([
    database.getAll('items'),
    database.get('device', 'info'),
  ]);
  saved = { items: new Map(items.map((item) => [item.key, item])), device: device ?? {} };
  return saved;
}

/** Saves all the changes together, or none of them. */
export async function save(changes: Change[], device: DeviceInfo = {}): Promise<Saved> {
  return write(
    changes.map((change) => ({ ...change, changedAt: nextTime() })),
    device,
  );
}

/** Saves items from another device, skipping any that were changed here since. */
export async function addNewer(items: Map<string, Item>, device: DeviceInfo): Promise<Saved> {
  const newer = [...items.values()].filter((item) => {
    const current = saved.items.get(item.key);
    return !current || isNewer(item, current);
  });
  return write(newer, device);
}

async function write(changed: Item[], device: DeviceInfo): Promise<Saved> {
  const next: Saved = {
    items: new Map(saved.items),
    device: { ...saved.device, ...device },
  };
  for (const item of changed) next.items.set(item.key, item);

  if (database) {
    const transaction = database.transaction(['items', 'device'], 'readwrite', {
      durability: 'strict',
    });
    const items = transaction.objectStore('items');
    await Promise.all([
      ...changed.map((item) => items.put(item)),
      transaction.objectStore('device').put(next.device, 'info'),
      transaction.done,
    ]);
  }
  return finish(next);
}

/** Swaps everything on this device for something else, such as a backup or nothing at all. */
export async function replaceEverything(next: Saved): Promise<Saved> {
  if (database) {
    const transaction = database.transaction(['items', 'device'], 'readwrite', {
      durability: 'strict',
    });
    const items = transaction.objectStore('items');
    await Promise.all([
      items.clear(),
      ...[...next.items.values()].map((item) => items.put(item)),
      transaction.objectStore('device').put(next.device, 'info'),
      transaction.done,
    ]);
  }
  return finish(next);
}

function finish(next: Saved): Saved {
  saved = next;
  otherTabs?.postMessage('changed');
  return saved;
}

/** The time now, but always later than any change already saved, even if the clock was set back. */
let latest = 0;
function nextTime(): number {
  for (const item of saved.items.values()) latest = Math.max(latest, item.changedAt);
  latest = Math.max(Date.now(), latest + 1);
  return latest;
}

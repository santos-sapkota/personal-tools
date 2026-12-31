import { openDB, type IDBPDatabase } from 'idb';
import { isNewer } from '../sync/merge';

/**
 * One saved thing, such as a bill or a rate. Everything is saved as small separate items, so that
 * a sync can merge two devices one by one and keep whichever changed last.
 */
export interface Item<Value> {
  /** What kind of thing it is and its id: "bill:<id>". */
  key: string;
  /** Null once deleted, so a deletion can be synced too. */
  value: Value | null;
  changedAt: number;
}

export type Change<Value> = Pick<Item<Value>, 'key' | 'value'>;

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

/** What is saved, mirrored in memory. The screens read this and never touch the database. */
export interface Saved<Value> {
  items: Map<string, Item<Value>>;
  device: DeviceInfo;
}

/**
 * A tool's own database on this device. Nothing opens until it is first used.
 * "upgrade" converts records from an older version of the app. It gives the same map back when
 * there is nothing to convert.
 */
export function createItemDatabase<Value>(
  name: string,
  upgrade: (items: Map<string, Item<Value>>) => Map<string, Item<Value>> = (items) => items,
) {
  type Contents = Saved<Value>;
  let database: IDBPDatabase | null = null;
  let saved: Contents = { items: new Map(), device: {} };
  let latest = 0;

  const otherTabs = 'BroadcastChannel' in globalThis ? new BroadcastChannel(name) : null;

  async function connect() {
    try {
      return await openDB(name, 1, {
        upgrade(db) {
          db.createObjectStore('items', { keyPath: 'key' });
          db.createObjectStore('device');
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

  async function load(): Promise<Contents> {
    database ??= await connect();
    if (!database) return saved;
    const [items, device] = await Promise.all([
      database.getAll('items') as Promise<Item<Value>[]>,
      database.get('device', 'info') as Promise<DeviceInfo | undefined>,
    ]);
    saved = { items: new Map(items.map((item) => [item.key, item])), device: device ?? {} };
    const upgraded = upgrade(saved.items);
    if (upgraded === saved.items) return saved;
    return write({ ...saved, items: upgraded }, upgraded.values(), true);
  }

  /** Writes everything together, or none of it. */
  async function write(next: Contents, changed: Iterable<Item<Value>>, clearFirst: boolean) {
    if (database) {
      const transaction = database.transaction(['items', 'device'], 'readwrite', {
        durability: 'strict',
      });
      const items = transaction.objectStore('items');
      await Promise.all([
        clearFirst && items.clear(),
        ...[...changed].map((item) => items.put(item)),
        transaction.objectStore('device').put(next.device, 'info'),
        transaction.done,
      ]);
    }
    saved = next;
    otherTabs?.postMessage('changed');
    return saved;
  }

  /** The time now, but always later than any saved change, even if the clock was set back. */
  function nextTime(): number {
    for (const item of saved.items.values()) latest = Math.max(latest, item.changedAt);
    latest = Math.max(Date.now(), latest + 1);
    return latest;
  }

  return {
    load,

    save(changes: Change<Value>[], device: DeviceInfo = {}): Promise<Contents> {
      const changed = changes.map((change) => ({ ...change, changedAt: nextTime() }));
      const items = new Map(saved.items);
      for (const item of changed) items.set(item.key, item);
      return write({ items, device: { ...saved.device, ...device } }, changed, false);
    },

    /** Saves items from another device, skipping any that were changed here since. */
    addNewer(items: Map<string, Item<Value>>, device: DeviceInfo): Promise<Contents> {
      const newer = [...items.values()].filter((item) => {
        const current = saved.items.get(item.key);
        return !current || isNewer(item, current);
      });
      const all = new Map(saved.items);
      for (const item of newer) all.set(item.key, item);
      return write({ items: all, device: { ...saved.device, ...device } }, newer, false);
    },

    /** Swaps everything on this device for something else, such as a backup or nothing at all. */
    replaceEverything: (next: Contents): Promise<Contents> =>
      write(next, next.items.values(), true),

    /** False when the browser refuses to store anything, as some private windows do. */
    canSave: () => database !== null,

    /** Tells when another open tab changed something. Gives a function that stops listening. */
    onChangeInOtherTab(listener: () => void): () => void {
      otherTabs?.addEventListener('message', listener);
      return () => otherTabs?.removeEventListener('message', listener);
    },
  };
}

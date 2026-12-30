/* The local database. One table of records, so a later Sync can merge record by record. */
const NAME = 'personal-tools-money';
let db = null, last = 0;
const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = t => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(t.error || new Error('Not saved')); });

export const records = new Map();
export const local = {};        /* stays on this device: last backup time, example data flag */
export let durable = false;     /* false when the browser refuses a database */

const line = 'BroadcastChannel' in globalThis ? new BroadcastChannel(NAME) : null;
export const onOtherTab = fn => { if (line) line.onmessage = fn; };

export async function load() {
  if (!db) {
    try {
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('records', { keyPath: 'k' }); r.result.createObjectStore('local'); };
      db = await wait(r);
      db.onversionchange = () => { db.close(); location.reload(); };
      durable = true;
    } catch { db = null; durable = false; return; }
  }
  const t = db.transaction(['records', 'local']), all = wait(t.objectStore('records').getAll());
  const keys = wait(t.objectStore('local').getAllKeys()), vals = wait(t.objectStore('local').getAll());
  const [R, K, V] = await Promise.all([all, keys, vals]);
  records.clear();
  for (const r of R) { records.set(r.k, r); last = Math.max(last, r.u); }
  for (const k in local) delete local[k];
  K.forEach((k, i) => { local[k] = V[i]; });
}

/* Saves all changes together or none of them. Pass null to delete. */
export async function commit(changes, loc = {}) {
  const rows = changes.map(([k, v]) => ({ k, v, u: last = Math.max(Date.now(), last + 1) }));
  if (db) {
    const t = db.transaction(['records', 'local'], 'readwrite', { durability: 'strict' }), end = done(t);
    for (const r of rows) t.objectStore('records').put(r);
    for (const k in loc) t.objectStore('local').put(loc[k], k);
    await end;
  }
  for (const r of rows) records.set(r.k, r);
  Object.assign(local, loc);
  line?.postMessage(1);
}

/* Swaps everything on this device for another set of records. */
export async function replaceAll(map, loc) {
  const rows = [...map.values()];
  if (db) {
    const t = db.transaction(['records', 'local'], 'readwrite', { durability: 'strict' }), end = done(t);
    t.objectStore('records').clear(); t.objectStore('local').clear();
    for (const r of rows) t.objectStore('records').put(r);
    for (const k in loc) t.objectStore('local').put(loc[k], k);
    await end;
  }
  records.clear();
  for (const r of rows) { records.set(r.k, r); last = Math.max(last, r.u); }
  for (const k in local) delete local[k];
  Object.assign(local, loc);
  line?.postMessage(1);
}

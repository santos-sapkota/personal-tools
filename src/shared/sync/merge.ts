import type { Item } from '../storage/itemDatabase';

type Items<Value> = Map<string, Item<Value>>;

/** Joins the items of two devices. For each item, whichever changed last wins. */
export function newestOfEach<Value>(ours: Items<Value>, theirs: Items<Value>): Items<Value> {
  const merged = new Map(ours);
  for (const item of theirs.values()) {
    const current = merged.get(item.key);
    if (!current || isNewer(item, current)) merged.set(item.key, item);
  }
  return merged;
}

/** If both changed at the same moment, compares the text, so every device picks the same one. */
export function isNewer(item: Item<unknown>, other: Item<unknown>): boolean {
  if (item.changedAt !== other.changedAt) return item.changedAt > other.changedAt;
  return JSON.stringify(item.value) > JSON.stringify(other.value);
}

/** How many items in one set are missing from the other, or newer than there. */
export const countNews = (from: Items<unknown>, against: Items<unknown>): number =>
  [...from.values()].filter((item) => {
    const other = against.get(item.key);
    return !other || isNewer(item, other);
  }).length;

/** How many changes were made after a backup or a sync. */
export const countChangesSince = ({ items }: { items: Items<unknown> }, time = 0): number =>
  [...items.values()].filter((item) => item.changedAt > time).length;

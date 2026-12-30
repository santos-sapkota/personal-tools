import type { Entry } from '../model/types';
import { accountKey, type Item } from './items';

/** Joins the items of two devices. For each item, whichever changed last wins. */
export function mergeItems(ours: Map<string, Item>, theirs: Map<string, Item>): Map<string, Item> {
  const merged = new Map(ours);
  for (const item of theirs.values()) {
    const current = merged.get(item.key);
    if (!current || isNewer(item, current)) merged.set(item.key, item);
  }
  bringBackUsedAccounts(merged, ours, theirs);
  return merged;
}

/** If both changed at the same moment, compares the text, so every device picks the same one. */
export function isNewer(item: Item, other: Item): boolean {
  if (item.changedAt !== other.changedAt) return item.changedAt > other.changedAt;
  return JSON.stringify(item.value) > JSON.stringify(other.value);
}

/** How many items in one set are missing from the other, or newer than there. */
export function countNews(from: Map<string, Item>, against: Map<string, Item>): number {
  return [...from.values()].filter((item) => {
    const other = against.get(item.key);
    return !other || isNewer(item, other);
  }).length;
}

/** One device may delete an unused account while the other adds an entry to it. Keep the account. */
function bringBackUsedAccounts(
  merged: Map<string, Item>,
  ours: Map<string, Item>,
  theirs: Map<string, Item>,
) {
  for (const { key, value } of [...merged.values()]) {
    if (!key.startsWith('entry:') || value === null) continue;
    for (const id of accountsUsedBy(value as Entry)) {
      const deleted = merged.get(accountKey(id));
      if (!deleted || deleted.value !== null) continue;
      const kept = [ours, theirs]
        .map((items) => items.get(deleted.key))
        .find((item) => item?.value);
      if (kept) merged.set(kept.key, { ...kept, changedAt: deleted.changedAt + 1 });
    }
  }
}

function accountsUsedBy(entry: Entry): string[] {
  const ids: string[] = [];
  if ('accountId' in entry && entry.accountId) ids.push(entry.accountId);
  if (entry.type === 'transfer') ids.push(entry.toAccountId);
  return ids;
}

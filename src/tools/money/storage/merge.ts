import { newestOfEach } from '../../../shared/sync/merge';
import type { Entry } from '../model/types';
import { accountKey, type Item } from './items';

/** Joins the items of two devices, keeping the newest of each and any account still in use. */
export function mergeItems(ours: Map<string, Item>, theirs: Map<string, Item>): Map<string, Item> {
  const merged = newestOfEach(ours, theirs);
  bringBackUsedAccounts(merged, ours, theirs);
  return merged;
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

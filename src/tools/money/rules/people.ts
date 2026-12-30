import { round2 } from '../../../shared/numbers';
import type { Entry, MoneyData, Settings } from '../model/types';

/** Finds a name in a list, ignoring capitals. */
export const findName = (names: Iterable<string>, name: string): string | undefined =>
  [...names].find((other) => other.toLowerCase() === name.toLowerCase());

export const tidyName = (name: string): string => name.trim().replace(/\s+/g, ' ');

/** Everyone who appears anywhere, so names can be suggested and spelled the same way each time. */
export function knownPeople({ settings, entries }: MoneyData): string[] {
  const names = new Set(settings.family);
  for (const entry of entries) {
    if ('person' in entry) names.add(entry.person);
    if (entry.type === 'sharedBill' && entry.paidBy === 'me') {
      for (const share of entry.shares) names.add(share.person);
    }
  }
  return [...names];
}

export interface RenameResult {
  /** Only the entries that changed. */
  entries: Entry[];
  settings: Settings;
}

/** Renames a person everywhere. If the new name already exists, the two become one person. */
export function renamePerson(data: MoneyData, from: string, to: string): RenameResult {
  const rename = (name: string) => (name === from ? to : name);
  const { settings } = data;

  const providedBefore = { ...settings.providedBefore };
  if (from !== to && from in providedBefore) {
    providedBefore[to] = round2((providedBefore[to] ?? 0) + providedBefore[from]);
    delete providedBefore[from];
  }
  return {
    entries: data.entries
      .filter((entry) => mentions(entry, from))
      .map((entry) => renameInEntry(entry, rename)),
    settings: {
      ...settings,
      family: [...new Set(settings.family.map(rename))],
      together: settings.together && rename(settings.together),
      providedBefore,
    },
  };
}

function mentions(entry: Entry, name: string): boolean {
  if (entry.type === 'expense') return entry.forWhom === name;
  if (entry.type === 'sharedBill' && entry.paidBy === 'me') {
    return entry.shares.some((share) => share.person === name);
  }
  return 'person' in entry && entry.person === name;
}

function renameInEntry(entry: Entry, rename: (name: string) => string): Entry {
  if (entry.type === 'expense') return { ...entry, forWhom: rename(entry.forWhom) };
  if (entry.type === 'sharedBill' && entry.paidBy === 'me') {
    const shares = entry.shares.map((share) => ({ ...share, person: rename(share.person) }));
    return { ...entry, shares };
  }
  return 'person' in entry ? { ...entry, person: rename(entry.person) } : entry;
}

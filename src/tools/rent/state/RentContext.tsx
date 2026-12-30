import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { RentData } from '../model/types';
import { database } from '../storage/database';
import { toRentData, type DeviceInfo, type RentChange, type RentSaved } from '../storage/items';

interface Rent {
  data: RentData;
  saved: RentSaved;
  /** Saves changes on this device and refreshes every screen. */
  save: (changes: RentChange[], device?: Partial<DeviceInfo>) => Promise<void>;
  /** Swaps all records for others. Gives a function that puts the old ones back. */
  replaceEverything: (next: RentSaved) => Promise<() => Promise<void>>;
}

const RentContext = createContext<Rent | null>(null);

/** The records and ways to change them. The sums are in the rules folder. */
export function useRent(): Rent {
  const rent = useContext(RentContext);
  if (!rent) throw new Error('useRent only works inside RentProvider');
  return rent;
}

export function RentProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<RentSaved | null>(null);

  useEffect(() => {
    const reload = async () => setSaved(await database.load());
    void reload();
    return database.onChangeInOtherTab(() => void reload());
  }, []);

  const save = useCallback(async (changes: RentChange[], device?: Partial<DeviceInfo>) => {
    setSaved(await database.save(changes, device));
  }, []);

  const replaceEverything = useCallback(
    async (next: RentSaved) => {
      const before = saved;
      setSaved(await database.replaceEverything(next));
      return async () => {
        if (before) setSaved(await database.replaceEverything(before));
      };
    },
    [saved],
  );

  const rent = useMemo(
    () => saved && { data: toRentData(saved.items.values()), saved, save, replaceEverything },
    [saved, save, replaceEverything],
  );
  return rent && <RentContext value={rent}>{children}</RentContext>;
}

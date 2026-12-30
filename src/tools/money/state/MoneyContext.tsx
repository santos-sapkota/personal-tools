import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { formatMoney } from '../../../shared/numbers';
import type { Account, MoneyData } from '../model/types';
import { summarise, type Summary } from '../rules/summary';
import * as database from '../storage/database';
import type { DeviceInfo, Saved } from '../storage/database';
import { toMoneyData, type Change } from '../storage/items';
import { guessCurrency } from './guessCurrency';

interface Money {
  data: MoneyData;
  summary: Summary;
  saved: Saved;
  /** Saves changes on this device and refreshes every screen. */
  save: (changes: Change[], device?: DeviceInfo) => Promise<void>;
  /** Swaps all records for others. Gives a function that puts the old ones back. */
  replaceEverything: (next: Saved) => Promise<() => Promise<void>>;
  findAccount: (id: string) => Account | undefined;
  accountName: (id: string) => string;
  /** An exact amount, in the main currency unless another is given. */
  money: (amount: number, currency?: string) => string;
  /** An amount rounded to whole rupees, for totals. */
  wholeMoney: (amount: number) => string;
}

const MoneyContext = createContext<Money | null>(null);

/** The records, what they add up to, and ways to change them. */
export function useMoney(): Money {
  const money = useContext(MoneyContext);
  if (!money) throw new Error('useMoney only works inside MoneyProvider');
  return money;
}

export function MoneyProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved | null>(null);

  useEffect(() => {
    const refresh = () => void database.load().then(setSaved);
    refresh();
    return database.onChangeInOtherTab(refresh);
  }, []);

  const save = useCallback(async (changes: Change[], device?: DeviceInfo) => {
    setSaved(await database.save(changes, device));
  }, []);

  const replaceEverything = useCallback(
    async (next: Saved) => {
      const before = saved;
      setSaved(await database.replaceEverything(next));
      return async () => {
        if (before) setSaved(await database.replaceEverything(before));
      };
    },
    [saved],
  );

  const money = useMemo(
    () => saved && buildMoney(saved, save, replaceEverything),
    [saved, save, replaceEverything],
  );
  return money && <MoneyContext value={money}>{children}</MoneyContext>;
}

function buildMoney(
  saved: Saved,
  save: Money['save'],
  replaceEverything: Money['replaceEverything'],
): Money {
  const data = toMoneyData(saved.items.values(), guessCurrency());
  const { mainCurrency } = data.settings;
  const findAccount = (id: string) => data.accounts.find((account) => account.id === id);
  return {
    data,
    summary: summarise(data),
    saved,
    save,
    replaceEverything,
    findAccount,
    accountName: (id) => findAccount(id)?.name ?? 'Removed account',
    money: (amount, currency = mainCurrency) => formatMoney(amount, currency),
    wholeMoney: (amount) => formatMoney(Math.round(amount), mainCurrency),
  };
}

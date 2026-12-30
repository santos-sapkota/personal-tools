import { monthOf, thisYear, type Month } from '../../../shared/dates';
import { addTo, round2 } from '../../../shared/numbers';
import { GENERAL_TOPIC } from '../model/choices';
import type { Entry, MoneyData } from '../model/types';
import { effectOf, toMainCurrency } from './effects';

/** What is open between me and one person about one topic. */
export interface PersonBalance {
  person: string;
  topic: string;
  currency: string;
  /** Positive: they owe me. Negative: I owe them, or I'm holding it for them. */
  amount: number;
  /** True when this topic is about money I hold for them, such as rent I pass on. */
  isHeld: boolean;
}

export interface MonthTotals {
  income: number;
  spent: number;
  given: number;
  kept: number;
  byCategory: Map<string, number>;
}

/** Where I stand today, in the main currency. */
export interface Standing {
  inAccounts: number;
  shares: number;
  cardDebt: number;
  owedToMe: number;
  iOwe: number;
  holding: number;
  /** In accounts, less everything I owe or hold for others. */
  reallyMine: number;
  /** Really mine, plus what people owe me and my shares. */
  altogether: number;
}

export interface Summary {
  accountBalances: Map<string, number>;
  personBalances: PersonBalance[];
  months: Map<Month, MonthTotals>;
  /** How much was moved into each account this year, for dollar card limits. */
  loadedThisYear: Map<string, number>;
  standing: Standing;
  /** True when some amounts are left out because no dollar rate is set. */
  needsDollarRate: boolean;
}

export const topicOf = (entry: Entry): string => ('topic' in entry ? entry.topic : GENERAL_TOPIC);

/** Topics that hold someone's money, as "person / topic" keys. */
export function heldTopics(entries: Entry[]): Set<string> {
  return new Set(
    entries.flatMap((entry) =>
      entry.type === 'held' ? [topicKey(entry.person, entry.topic)] : [],
    ),
  );
}
export const topicKey = (person: string, topic: string) => JSON.stringify([person, topic]);

export function summarise(data: MoneyData): Summary {
  const accountBalances = findAccountBalances(data);
  const personBalances = findPersonBalances(data.entries);
  return {
    accountBalances,
    personBalances,
    months: findMonthTotals(data),
    loadedThisYear: findLoadedThisYear(data.entries),
    standing: findStanding(data, accountBalances, personBalances),
    needsDollarRate: needsDollarRate(data),
  };
}

function findAccountBalances({ accounts, entries }: MoneyData): Map<string, number> {
  const balances = new Map(accounts.map((account) => [account.id, account.openingBalance]));
  for (const entry of entries) {
    for (const { accountId, change } of effectOf(entry).accounts) {
      addTo(balances, accountId, change);
    }
  }
  return balances;
}

function findPersonBalances(entries: Entry[]): PersonBalance[] {
  const held = heldTopics(entries);
  const balances = new Map<string, PersonBalance>();
  for (const entry of entries) {
    const topic = topicOf(entry);
    for (const { person, currency, change } of effectOf(entry).people) {
      const key = JSON.stringify([person, topic, currency]);
      const isHeld = held.has(topicKey(person, topic));
      const balance = balances.get(key) ?? { person, topic, currency, amount: 0, isHeld };
      balance.amount = round2(balance.amount + change);
      balances.set(key, balance);
    }
  }
  return [...balances.values()];
}

function findMonthTotals({ settings, entries }: MoneyData): Map<Month, MonthTotals> {
  const months = new Map<Month, MonthTotals>();
  for (const entry of entries) {
    const effect = effectOf(entry);
    const inMain = (amount: number) =>
      toMainCurrency(settings, amount, entry.currency, entry.dollarRate);
    const month = months.get(monthOf(entry.date)) ?? emptyMonth();
    const spent = inMain(effect.spent);

    month.income += inMain(effect.income);
    month.spent += spent;
    month.given += inMain(effect.given);
    month.kept = month.income - month.spent - month.given;
    if (spent) addTo(month.byCategory, effect.spentOn, spent);
    months.set(monthOf(entry.date), month);
  }
  return months;
}

export const emptyMonth = (): MonthTotals => ({
  income: 0,
  spent: 0,
  given: 0,
  kept: 0,
  byCategory: new Map(),
});

function findLoadedThisYear(entries: Entry[]): Map<string, number> {
  const loaded = new Map<string, number>();
  for (const entry of entries) {
    if (entry.type === 'transfer' && entry.date.startsWith(`${thisYear()}-`)) {
      addTo(loaded, entry.toAccountId, entry.amountReceived);
    }
  }
  return loaded;
}

function findStanding(
  { settings, accounts }: MoneyData,
  accountBalances: Map<string, number>,
  personBalances: PersonBalance[],
): Standing {
  let inAccounts = 0;
  let shares = 0;
  let cardDebt = 0;
  for (const account of accounts) {
    const balance = accountBalances.get(account.id) ?? 0;
    const amount = toMainCurrency(settings, balance, account.currency);
    if (account.kind === 'shares') shares += amount;
    else if (account.kind === 'credit' && amount < 0) cardDebt -= amount;
    else inAccounts += amount;
  }

  let owedToMe = 0;
  let iOwe = 0;
  let holding = 0;
  for (const balance of personBalances) {
    const amount = toMainCurrency(settings, balance.amount, balance.currency);
    if (amount > 0) owedToMe += amount;
    else if (balance.isHeld) holding -= amount;
    else iOwe -= amount;
  }

  const reallyMine = inAccounts - cardDebt - iOwe - holding;
  return {
    inAccounts: round2(inAccounts),
    shares: round2(shares),
    cardDebt: round2(cardDebt),
    owedToMe: round2(owedToMe),
    iOwe: round2(iOwe),
    holding: round2(holding),
    reallyMine: round2(reallyMine),
    altogether: round2(reallyMine + owedToMe + shares),
  };
}

function needsDollarRate({ settings, accounts, entries }: MoneyData): boolean {
  if (settings.dollarRate) return false;
  const isForeign = (currency: string) => currency !== settings.mainCurrency;
  return (
    accounts.some((account) => isForeign(account.currency)) ||
    entries.some((entry) => isForeign(entry.currency) && !entry.dollarRate)
  );
}

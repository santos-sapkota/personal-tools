import type { Day } from '../../../shared/dates';
import { addTo, round2, sum } from '../../../shared/numbers';
import { ME, TOGETHER } from '../model/choices';
import type { Entry, MoneyData } from '../model/types';
import { effectOf, spentFor, toMainCurrency } from './effects';
import { heldTopics, topicKey, topicOf } from './summary';

/** One line of the report. */
export interface Flow {
  name: string;
  amount: number;
  /** True when the money wasn't used up: it went to savings, shares, loans or old debts. */
  isKept?: boolean;
  /** What the line is made of, by category or by person. */
  parts?: Map<string, number>;
}

export interface WhereItWent {
  cameIn: Flow[];
  wentTo: Flow[];
  total: number;
  income: number;
  used: number;
  kept: number;
}

/** How much each kind of place grew (+) or shrank (−) over the period. */
interface Changes {
  everyday: number;
  savings: number;
  shares: number;
  cards: number;
  lent: number;
  owed: number;
  held: number;
}

/**
 * Follows every rupee in a period. Both sides always add up to the same total:
 *   came in = income, borrowing, money held for others, and money taken out of accounts
 *   went to = spending, giving, lending, paying back debts, and money added to accounts
 */
export function whereItWent(data: MoneyData, isInPeriod: (day: Day) => boolean): WhereItWent {
  const entries = data.entries.filter((entry) => isInPeriod(entry.date));
  const used = findUse(data, entries);
  const changes: Changes = {
    ...findAccountChanges(data, entries),
    ...findDebtChanges(data, isInPeriod),
  };

  const cameIn: Flow[] = [];
  const wentTo: Flow[] = [];
  const add = (list: Flow[], name: string, parts: Map<string, number>) => {
    const amount = round2(sum(parts.values()));
    if (amount) list.push({ name, amount, parts });
  };
  /** Growth is somewhere the money went; shrinking is somewhere it came from. */
  const addChange = (change: number, grew: string, shrank: string, isKept = true) => {
    const amount = round2(change);
    if (amount > 0) wentTo.push({ name: grew, amount, isKept });
    if (amount < 0) cameIn.push({ name: shrank, amount: -amount });
  };

  const { together } = data.settings;
  add(cameIn, 'Income', used.income);
  add(wentTo, 'Your own living', used.me);
  add(wentTo, together ? `Together with ${together}` : 'Together', used.together);
  add(wentTo, 'Family', used.family);
  add(wentTo, 'Other people', used.others);
  addChange(changes.savings, 'Added to savings', 'Taken from savings');
  addChange(changes.shares, 'Put into shares', 'Taken out of shares');
  addChange(changes.everyday, 'Left in your accounts', 'Taken from your accounts');
  addChange(changes.lent, 'Lent, still to come back', 'Lent money that came back');
  addChange(-changes.owed, 'Paid back what you owed', 'Borrowed');
  addChange(changes.cards, 'Paid off credit cards', 'Put on credit cards');
  addChange(-changes.held, 'Passed on to its owner', 'Held for others', false);

  const biggestFirst = (a: Flow, b: Flow) => b.amount - a.amount;
  const income = round2(sum(used.income.values()));
  const totalUsed = round2(
    sum([used.me, used.together, used.family, used.others].map((parts) => sum(parts.values()))),
  );
  return {
    cameIn: cameIn.sort(biggestFirst),
    wentTo: wentTo.sort(biggestFirst),
    total: round2(sum(wentTo.map((flow) => flow.amount))),
    income,
    used: totalUsed,
    kept: round2(income - totalUsed),
  };
}

/** Income by category, and everything used up: my spending by category, other people's by name. */
function findUse({ settings }: MoneyData, entries: Entry[]) {
  const totals = {
    income: new Map<string, number>(),
    me: new Map<string, number>(),
    together: new Map<string, number>(),
    family: new Map<string, number>(),
    others: new Map<string, number>(),
  };
  const peopleTotals = (person: string) =>
    settings.family.includes(person) ? totals.family : totals.others;

  for (const entry of entries) {
    const effect = effectOf(entry);
    const inMain = (amount: number) =>
      toMainCurrency(settings, amount, entry.currency, entry.dollarRate);

    if (entry.type === 'income') addTo(totals.income, entry.category, inMain(effect.income));
    if (entry.type === 'given') {
      addTo(peopleTotals(entry.person), entry.person, inMain(effect.given));
    }
    if (effect.spent) {
      const spent = inMain(effect.spent);
      const person = spentFor(entry);
      if (person === ME) addTo(totals.me, effect.spentOn, spent);
      else if (person === TOGETHER) addTo(totals.together, effect.spentOn, spent);
      else addTo(peopleTotals(person), person, spent);
    }
  }
  return totals;
}

function findAccountChanges({ settings, accounts }: MoneyData, entries: Entry[]) {
  const changes = { everyday: 0, savings: 0, shares: 0, cards: 0 };
  const kinds = new Map(accounts.map((account) => [account.id, account.kind]));
  const add = (accountId: string, amount: number) => {
    const kind = kinds.get(accountId);
    if (kind === 'savings') changes.savings += amount;
    else if (kind === 'shares') changes.shares += amount;
    else if (kind === 'credit') changes.cards += amount;
    else changes.everyday += amount;
  };

  for (const entry of entries) {
    const inMain = (amount: number) =>
      toMainCurrency(settings, amount, entry.currency, entry.dollarRate);
    if (entry.type === 'transfer') {
      // Both ends use the amount that left, so a currency change never looks like a gain or loss.
      add(entry.accountId, -inMain(entry.amount + (entry.fee ?? 0)));
      add(entry.toAccountId, inMain(entry.amount));
    } else {
      for (const { accountId, change } of effectOf(entry).accounts) add(accountId, inMain(change));
    }
  }
  return changes;
}

/**
 * How lending and debts changed. Earlier entries count too, because whether a payment clears
 * a debt or creates one depends on the balance it started from.
 */
function findDebtChanges({ settings, entries }: MoneyData, isInPeriod: (day: Day) => boolean) {
  const changes = { lent: 0, owed: 0, held: 0 };
  const held = heldTopics(entries);
  const balances = new Map<string, number>();

  for (const entry of entries.toReversed()) {
    for (const { person, currency, change } of effectOf(entry).people) {
      const topic = topicKey(person, topicOf(entry));
      const key = topic + currency;
      const before = balances.get(key) ?? 0;
      const after = round2(before + change);
      balances.set(key, after);

      const movedMoney = entry.type !== 'oldBalance' && change !== 0;
      if (!movedMoney || !isInPeriod(entry.date)) continue;

      // A repayment in another currency counts as what really left or reached the account.
      const amount = entry.type === 'repayment' ? entry.amount : Math.abs(change);
      const inMain = toMainCurrency(settings, amount, entry.currency, entry.dollarRate);
      const valueOfOne = inMain / Math.abs(change);
      const owedToMeChange = Math.max(0, after) - Math.max(0, before);
      const iOweChange = Math.max(0, -after) - Math.max(0, -before);

      changes.lent += owedToMeChange * valueOfOne;
      changes[held.has(topic) ? 'held' : 'owed'] += iOweChange * valueOfOne;
    }
  }
  return changes;
}

import { FormError } from '../../../../shared/components/FormDialog';
import { today, type Day } from '../../../../shared/dates';
import { newId } from '../../../../shared/ids';
import { parseAmount, round2, sum } from '../../../../shared/numbers';
import {
  GENERAL_TOPIC,
  INCOME_CATEGORIES,
  ME,
  OTHER,
  SPENDING_CATEGORIES,
  TOGETHER,
} from '../../model/choices';
import type { Entry, EntryType, MoneyData } from '../../model/types';
import { findName, knownPeople, tidyName } from '../../rules/people';
import { projectOf } from '../../rules/reports';
import { amountText, optionalAmount, requiredAmount } from '../readAmount';

/** The choice in "Who was it for?" that asks for a name. */
export const SOMEONE_ELSE = '+';

/** What is typed in the entry form. Amounts stay text until the entry is saved. */
export interface EntryDraft {
  /** The entry being edited, or null for a new one. */
  original: Entry | null;
  type: EntryType;
  amount: string;
  /** Empty means today, whenever the entry is saved. */
  date: Day | '';
  note: string;
  accountId: string;
  toAccountId: string;
  amountReceived: string;
  fee: string;
  category: string;
  /** "Me", "Together", a family member, or SOMEONE_ELSE. */
  forWhom: string;
  forWhomName: string;
  project: string;
  person: string;
  topic: string;
  direction: 'in' | 'out';
  /** Currency of the debt a repayment clears, or of an entry that uses no account. */
  debtCurrency: string;
  debtAmount: string;
  paidBy: 'me' | 'them';
  myShare: string;
  /** People sharing a bill I paid, separated by commas. */
  sharedWith: string;
  /** Shares changed by hand, by name. Everyone else pays an equal share. */
  customShares: Record<string, string>;
}

export function newDraft(data: MoneyData, start: Partial<EntryDraft>): EntryDraft {
  return {
    original: null,
    type: 'expense',
    amount: '',
    date: '',
    note: '',
    accountId: usualAccountId(data, start),
    toAccountId: '',
    amountReceived: '',
    fee: '',
    category: '',
    forWhom: ME,
    forWhomName: '',
    project: '',
    person: '',
    topic: '',
    direction: 'in',
    debtCurrency: data.settings.mainCurrency,
    debtAmount: '',
    paidBy: 'me',
    myShare: '',
    sharedWith: '',
    customShares: {},
    ...start,
  };
}

/** The last account used, or the first everyday one. */
function usualAccountId({ accounts }: MoneyData, start: Partial<EntryDraft>): string {
  const choices = accounts.filter((account) => !account.hidden && account.id !== start.toAccountId);
  const last = choices.find((account) => account.id === lastAccountId());
  const everyday = choices.find((account) =>
    ['cash', 'bank', 'wallet', 'dollar'].includes(account.kind),
  );
  const isTransfer = start.type === 'transfer';
  return ((!isTransfer && last) || everyday || choices[0])?.id ?? '';
}

const LAST_ACCOUNT = 'money-last-account';
const lastAccountId = () => localStorage.getItem(LAST_ACCOUNT);
export const rememberAccount = (id: string) => localStorage.setItem(LAST_ACCOUNT, id);

export function draftFrom(data: MoneyData, entry: Entry): EntryDraft {
  const draft = newDraft(data, {
    original: entry,
    type: entry.type,
    amount: amountText(entry.amount),
    date: entry.date,
    note: entry.note,
    debtCurrency: entry.currency,
    project: projectOf(entry) ?? '',
  });
  if ('accountId' in entry) draft.accountId = entry.accountId;
  if ('category' in entry) draft.category = entry.category;
  if ('person' in entry) draft.person = entry.person;
  if ('topic' in entry) draft.topic = entry.topic;
  if ('direction' in entry) draft.direction = entry.direction;

  if (entry.type === 'expense') {
    const isListed = whoChoices(data).includes(entry.forWhom);
    draft.forWhom = isListed ? entry.forWhom : SOMEONE_ELSE;
    draft.forWhomName = isListed ? '' : entry.forWhom;
  }
  if (entry.type === 'transfer') {
    draft.toAccountId = entry.toAccountId;
    draft.amountReceived = amountText(entry.amountReceived);
    draft.fee = amountText(entry.fee);
  }
  if (entry.type === 'repayment') {
    draft.debtCurrency = entry.debtCurrency;
    draft.debtAmount = amountText(entry.debtAmount);
  }
  if (entry.type === 'sharedBill') {
    draft.paidBy = entry.paidBy;
    if (entry.paidBy === 'them') draft.myShare = amountText(entry.myShare);
    else {
      draft.sharedWith = entry.shares.map((share) => share.person).join(', ');
      draft.customShares = Object.fromEntries(
        entry.shares.map((share) => [share.person, amountText(share.amount)]),
      );
    }
  }
  return draft;
}

/* ----- What the form works out while you type ----- */

export const whoChoices = ({ settings }: MoneyData) => [ME, TOGETHER, ...settings.family];

export function categoryChoices(draft: EntryDraft): string[] {
  const usual = draft.type === 'income' ? INCOME_CATEGORIES : SPENDING_CATEGORIES;
  const { original } = draft;
  // Keeps an old category that is no longer offered while its entry is being edited.
  const hasOldCategory =
    original?.type === draft.type && 'category' in original && !usual.includes(original.category);
  return hasOldCategory ? [...usual, original.category] : usual;
}

/** Empty until one is chosen, so nothing is filed in the wrong place by accident. */
export const categoryOf = (draft: EntryDraft): string => {
  const choices = categoryChoices(draft);
  return choices.includes(draft.category) ? draft.category : '';
};

/** The same choices, with the ones used most often lately first. */
export function categoriesByUse({ entries }: MoneyData, draft: EntryDraft): string[] {
  const isIncome = draft.type === 'income';
  const uses = new Map<string, number>();
  for (const entry of entries.slice(0, 200)) {
    if (!('category' in entry) || (entry.type === 'income') !== isIncome) continue;
    uses.set(entry.category, (uses.get(entry.category) ?? 0) + 1);
  }
  const usesOf = (name: string) => uses.get(name) ?? 0;
  return categoryChoices(draft).toSorted((a, b) => usesOf(b) - usesOf(a));
}

/** True for entries that leave all my accounts alone. */
export const usesNoAccount = (draft: EntryDraft) =>
  draft.type === 'oldBalance' || (draft.type === 'sharedBill' && draft.paidBy === 'them');

export function currencyOf(data: MoneyData, draft: EntryDraft): string {
  if (usesNoAccount(draft)) return draft.debtCurrency;
  const account = data.accounts.find((account) => account.id === draft.accountId);
  return account?.currency ?? data.settings.mainCurrency;
}

/** What each person owes for a bill I paid. */
export function sharesOf(data: MoneyData, draft: EntryDraft): { person: string; text: string }[] {
  const people = knownPeople(data);
  const names = draft.sharedWith.split(',').map(tidyName).filter(Boolean);
  const unique = [...new Set(names.map((name) => findName(people, name) ?? name))];
  const equalShare = round2((parseAmount(draft.amount) ?? 0) / (unique.length + 1));
  return unique.map((person) => ({
    person,
    text: draft.customShares[person] ?? String(equalShare),
  }));
}

/* ----- Turning the draft into an entry ----- */

/** Checks the draft and builds the entry. Throws a FormError that says what to fix. */
export function buildEntry(data: MoneyData, draft: EntryDraft): Entry {
  const { settings } = data;
  const { original, type } = draft;
  const currency = currencyOf(data, draft);
  const keepsRate = original?.currency === currency && original.dollarRate;

  const base = {
    id: original?.id ?? newId(),
    createdAt: original?.createdAt ?? Date.now(),
    date: draft.date || today(),
    amount: requiredAmount(draft.amount, 'Enter an amount above zero.'),
    currency,
    dollarRate: currency === settings.mainCurrency ? null : keepsRate || settings.dollarRate,
    note: draft.note.trim(),
  };
  const accountId = () => {
    if (!data.accounts.some((account) => account.id === draft.accountId)) {
      throw new FormError('Choose an account.');
    }
    return draft.accountId;
  };
  const category = () => {
    const chosen = categoryOf(draft);
    if (!chosen) throw new FormError('Choose a category.');
    if (chosen === OTHER && !base.note) {
      throw new FormError('Add a note, so you know later what “Other” was.');
    }
    return chosen;
  };
  const person = () => readPerson(data, draft.person, 'Enter a name.');
  const topic = () => matchSpelling(topicsIn(data), draft.topic) || GENERAL_TOPIC;
  const project = () => {
    const name = matchSpelling(projectsIn(data), draft.project);
    return name ? { project: name } : {};
  };

  switch (type) {
    case 'expense': {
      const forWhom =
        draft.forWhom === SOMEONE_ELSE
          ? readPerson(data, draft.forWhomName, 'Enter who it was for.')
          : draft.forWhom;
      return {
        ...base,
        type,
        accountId: accountId(),
        category: category(),
        forWhom,
        ...project(),
      };
    }
    case 'income':
      return { ...base, type, accountId: accountId(), category: category() };
    case 'transfer':
      return { ...base, type, accountId: accountId(), ...readTransfer(data, draft, base.amount) };
    case 'sharedBill': {
      const bill = { ...base, type, category: category(), topic: topic(), ...project() };
      if (draft.paidBy === 'them') {
        const myShare = requiredAmount(draft.myShare, 'Enter your share.');
        if (myShare > base.amount) throw new FormError('Your share is more than the bill.');
        return { ...bill, paidBy: 'them', person: person(), myShare };
      }
      const shares = readShares(data, draft, base.amount);
      return { ...bill, paidBy: 'me', accountId: accountId(), shares };
    }
    case 'lent':
    case 'borrowed':
    case 'held':
      return { ...base, type, person: person(), topic: topic(), accountId: accountId() };
    case 'repayment': {
      const { debtCurrency } = draft;
      const debtAmount =
        debtCurrency === currency
          ? base.amount
          : requiredAmount(draft.debtAmount, 'Enter how much of the debt this clears.');
      return {
        ...base,
        type,
        person: person(),
        topic: topic(),
        accountId: accountId(),
        direction: draft.direction,
        debtCurrency,
        debtAmount,
      };
    }
    case 'given':
      return { ...base, type, person: person(), accountId: accountId(), ...project() };
    case 'oldBalance':
      return {
        ...base,
        type,
        person: person(),
        topic: topic(),
        direction: draft.direction,
        reason: original?.type === 'oldBalance' ? original.reason : 'old',
      };
  }
}

function readTransfer(data: MoneyData, draft: EntryDraft, amount: number) {
  const from = data.accounts.find((account) => account.id === draft.accountId);
  const to = data.accounts.find((account) => account.id === draft.toAccountId);
  if (!to || to.id === from?.id) throw new FormError('Choose where the money goes.');
  return {
    toAccountId: to.id,
    amountReceived: readAmountReceived(data, draft, amount, from?.currency, to.currency),
    fee: optionalAmount(draft.fee, 'Check the fee.'),
  };
}

function readAmountReceived(
  { settings }: MoneyData,
  draft: EntryDraft,
  amount: number,
  fromCurrency: string | undefined,
  toCurrency: string,
): number {
  if (fromCurrency === toCurrency) return amount;
  const message = 'Enter the amount that arrives.';
  const { dollarRate } = settings;
  if (draft.amountReceived.trim() || !dollarRate) {
    return requiredAmount(draft.amountReceived, message);
  }
  return round2(toCurrency === 'USD' ? amount / dollarRate : amount * dollarRate);
}

function readShares(data: MoneyData, draft: EntryDraft, bill: number) {
  const shares = sharesOf(data, draft).map(({ person, text }) => {
    const amount = parseAmount(text);
    if (amount === null || amount < 0) throw new FormError(`Check what ${person} owes.`);
    return { person, amount };
  });
  if (!shares.length) throw new FormError('Add at least one person.');
  if (round2(sum(shares.map((share) => share.amount))) > bill) {
    throw new FormError('The shares add up to more than the bill.');
  }
  return shares;
}

/** Uses the spelling already known for a person, so "hari" and "Hari" stay one person. */
function readPerson(data: MoneyData, text: string, message: string): string {
  const name = matchSpelling(knownPeople(data), text);
  if (!name) throw new FormError(message);
  return name;
}

const matchSpelling = (known: string[], text: string) =>
  findName(known, tidyName(text)) ?? tidyName(text);

export const topicsIn = ({ entries }: MoneyData): string[] => [
  ...new Set(entries.flatMap((entry) => ('topic' in entry ? [entry.topic] : []))),
];
export const projectsIn = ({ entries }: MoneyData): string[] => [
  ...new Set(entries.flatMap((entry) => projectOf(entry) ?? [])),
];

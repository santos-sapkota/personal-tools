import { round2, sum } from '../../../shared/numbers';
import { BANK_FEES, ME } from '../model/choices';
import type { Entry, Settings } from '../model/types';

/** Everything one entry changes. Amounts are in the entry's own currency unless they say otherwise. */
export interface Effect {
  accounts: { accountId: string; change: number }[];
  /** A positive change means they owe me more; a negative one means I owe them more. */
  people: { person: string; currency: string; change: number }[];
  income: number;
  spent: number;
  given: number;
  spentOn: string;
}

const NOTHING: Effect = {
  accounts: [],
  people: [],
  income: 0,
  spent: 0,
  given: 0,
  spentOn: '',
};

/** The one place that decides what each type of entry does. Every balance and report is built on it. */
export function effectOf(entry: Entry): Effect {
  const { amount, currency } = entry;

  switch (entry.type) {
    case 'income':
      return {
        ...NOTHING,
        accounts: [{ accountId: entry.accountId, change: amount }],
        income: amount,
      };

    case 'expense':
      return {
        ...NOTHING,
        accounts: [{ accountId: entry.accountId, change: -amount }],
        spent: amount,
        spentOn: entry.category,
      };

    case 'transfer': {
      const fee = entry.fee ?? 0;
      return {
        ...NOTHING,
        accounts: [
          { accountId: entry.accountId, change: round2(-amount - fee) },
          { accountId: entry.toAccountId, change: entry.amountReceived },
        ],
        spent: fee,
        spentOn: BANK_FEES,
      };
    }

    case 'sharedBill': {
      if (entry.paidBy === 'them') {
        return {
          ...NOTHING,
          people: [{ person: entry.person, currency, change: -entry.myShare }],
          spent: entry.myShare,
          spentOn: entry.category,
        };
      }
      return {
        ...NOTHING,
        accounts: [{ accountId: entry.accountId, change: -amount }],
        people: entry.shares.map((share) => ({
          person: share.person,
          currency,
          change: share.amount,
        })),
        spent: round2(amount - sum(entry.shares.map((share) => share.amount))),
        spentOn: entry.category,
      };
    }

    case 'lent':
      return {
        ...NOTHING,
        accounts: [{ accountId: entry.accountId, change: -amount }],
        people: [{ person: entry.person, currency, change: amount }],
      };

    case 'borrowed':
    case 'held':
      return {
        ...NOTHING,
        accounts: [{ accountId: entry.accountId, change: amount }],
        people: [{ person: entry.person, currency, change: -amount }],
      };

    case 'repayment': {
      const sign = entry.direction === 'in' ? 1 : -1;
      return {
        ...NOTHING,
        accounts: [{ accountId: entry.accountId, change: sign * amount }],
        people: [
          {
            person: entry.person,
            currency: entry.debtCurrency,
            change: -sign * entry.debtAmount,
          },
        ],
      };
    }

    case 'given':
      return {
        ...NOTHING,
        accounts: [{ accountId: entry.accountId, change: -amount }],
        given: amount,
      };

    case 'oldBalance':
      return {
        ...NOTHING,
        people: [
          {
            person: entry.person,
            currency,
            change: entry.direction === 'in' ? amount : -amount,
          },
        ],
      };
  }
}

/** Converts to the main currency. A rate saved on an entry wins over today's rate. */
export function toMainCurrency(
  settings: Settings,
  amount: number,
  currency: string,
  savedRate?: number | null,
): number {
  if (!amount || currency === settings.mainCurrency) return amount;
  const rate = savedRate || settings.dollarRate;
  return rate ? amount * rate : 0;
}

/** Who an entry's spending was for. Only expenses can be for someone else. */
export const spentFor = (entry: Entry): string => (entry.type === 'expense' ? entry.forWhom : ME);

/** What an entry spent or gave, in the main currency. */
export function spendingOf(settings: Settings, entry: Entry) {
  const effect = effectOf(entry);
  const inMain = (amount: number) =>
    toMainCurrency(settings, amount, entry.currency, entry.dollarRate);
  return {
    spent: inMain(effect.spent),
    given: inMain(effect.given),
    category: effect.spentOn,
    forWhom: spentFor(entry),
  };
}

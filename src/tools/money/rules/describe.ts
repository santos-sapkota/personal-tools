import { formatMoney } from '../../../shared/numbers';
import { GENERAL_TOPIC, ME, TOGETHER } from '../model/choices';
import type { Entry } from '../model/types';
import { effectOf } from './effects';
import { projectOf } from './reports';

export interface EntryText {
  title: string;
  details: string;
  /** With + or − in front, or neither when no money came or went. */
  amount: string;
}

interface Context {
  accountName: (accountId: string) => string;
  /** Whether a topic is about money I hold for someone. */
  isHeld: (person: string, topic: string) => boolean;
}

/** How an entry reads in a list. */
export function describeEntry(entry: Entry, context: Context): EntryText {
  const { title, details, sign, amount = entry.amount } = partsOf(entry, context);
  const extras: string[] = [];
  if (entry.type === 'expense' && entry.forWhom !== ME) {
    extras.push(entry.forWhom === TOGETHER ? 'together' : `for ${entry.forWhom}`);
  }
  if ('topic' in entry && entry.topic !== GENERAL_TOPIC) extras.push(entry.topic);
  const project = projectOf(entry);
  if (project) extras.push(project);

  return {
    title: entry.note || title,
    details: [details, ...extras].join(', '),
    amount: sign + formatMoney(amount, entry.currency),
  };
}

function partsOf(
  entry: Entry,
  { accountName, isHeld }: Context,
): { title: string; details: string; sign: '+' | '−' | ''; amount?: number } {
  const money = (amount: number) => formatMoney(amount, entry.currency);

  switch (entry.type) {
    case 'income':
      return {
        title: entry.category,
        details: `${entry.category} into ${accountName(entry.accountId)}`,
        sign: '+',
      };
    case 'expense':
      return {
        title: entry.category,
        details: `${entry.category} from ${accountName(entry.accountId)}`,
        sign: '−',
      };
    case 'transfer': {
      const fee = entry.fee ? `, fee ${money(entry.fee)}` : '';
      return {
        title: 'Transfer',
        details: `${accountName(entry.accountId)} to ${accountName(entry.toAccountId)}${fee}`,
        sign: '',
      };
    }
    case 'sharedBill': {
      const details =
        entry.paidBy === 'them'
          ? `${entry.person} paid ${money(entry.amount)}, this is your share`
          : `Your share of ${money(entry.amount)}, with ${entry.shares.map((share) => share.person).join(', ')}`;
      return { title: entry.category, details, sign: '−', amount: effectOf(entry).spent };
    }
    case 'lent':
      return {
        title: `Lent to ${entry.person}`,
        details: `To ${entry.person} from ${accountName(entry.accountId)}`,
        sign: '−',
      };
    case 'borrowed':
      return {
        title: `Borrowed from ${entry.person}`,
        details: `From ${entry.person} into ${accountName(entry.accountId)}`,
        sign: '+',
      };
    case 'held':
      return {
        title: `Held for ${entry.person}`,
        details: `Held for ${entry.person}, into ${accountName(entry.accountId)}`,
        sign: '+',
      };
    case 'repayment': {
      const details = `${entry.person}, ${accountName(entry.accountId)}`;
      if (entry.direction === 'in') {
        return { title: `${entry.person} paid you back`, details, sign: '+' };
      }
      const verb = isHeld(entry.person, entry.topic) ? 'Passed on to' : 'Paid back';
      return { title: `${verb} ${entry.person}`, details, sign: '−' };
    }
    case 'given':
      return {
        title: `Given to ${entry.person}`,
        details: `Given to ${entry.person} from ${accountName(entry.accountId)}`,
        sign: '−',
      };
    case 'oldBalance':
      return {
        title: entry.reason === 'closed' ? 'Closed without paying' : 'Old balance',
        details: `${entry.person}, no money moved`,
        sign: '',
      };
  }
}

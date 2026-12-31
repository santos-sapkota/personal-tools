import type { IconName } from '../../../shared/components/Icon';
import type { EntryType } from './types';

/** Everything that can happen to money, in the words the person sees when adding it. */
export interface Happening {
  type: EntryType;
  icon: IconName;
  title: string;
  /** Only where the title could be taken two ways. */
  note?: string;
}

export const OWN_MONEY: Happening[] = [
  { type: 'expense', icon: 'out', title: 'I spent money' },
  { type: 'income', icon: 'in', title: 'I received money' },
  {
    type: 'transfer',
    icon: 'move',
    title: 'I moved money',
    note: 'Between accounts, or to pay a card',
  },
];

export const WITH_PEOPLE: Happening[] = [
  { type: 'sharedBill', icon: 'split', title: 'We split a bill' },
  { type: 'lent', icon: 'out', title: 'I lent money' },
  { type: 'borrowed', icon: 'in', title: 'I borrowed money' },
  { type: 'repayment', icon: 'back', title: 'A debt was paid back', note: 'By them or by you' },
  {
    type: 'held',
    icon: 'lock',
    title: 'I’m keeping someone’s money',
    note: 'To give back or pass on',
  },
  { type: 'given', icon: 'give', title: 'I gave money', note: 'It won’t come back' },
  {
    type: 'oldBalance',
    icon: 'book',
    title: 'An old debt',
    note: 'From before you used this app',
  },
];

export const happeningOf = (type: EntryType): Happening =>
  [...OWN_MONEY, ...WITH_PEOPLE].find((happening) => happening.type === type)!;

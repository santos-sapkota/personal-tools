import type { IconName } from '../../../shared/components/Icon';
import type { EntryType } from './types';

/** Everything that can happen to money, in the words the person sees when adding it. */
export interface Happening {
  type: EntryType;
  icon: IconName;
  title: string;
  note: string;
}

export const OWN_MONEY: Happening[] = [
  { type: 'expense', icon: 'out', title: 'I spent money', note: 'Food, bills, shopping' },
  { type: 'income', icon: 'in', title: 'I received money', note: 'Salary, interest, a refund' },
  {
    type: 'transfer',
    icon: 'move',
    title: 'I moved money',
    note: 'Between your own accounts, or to pay a card',
  },
];

export const WITH_PEOPLE: Happening[] = [
  { type: 'sharedBill', icon: 'split', title: 'We split a bill', note: 'Each person pays a share' },
  { type: 'lent', icon: 'out', title: 'I lent money', note: 'They will pay it back' },
  { type: 'borrowed', icon: 'in', title: 'I borrowed money', note: 'You will pay it back' },
  { type: 'repayment', icon: 'back', title: 'A debt was paid back', note: 'By them or by you' },
  {
    type: 'held',
    icon: 'lock',
    title: 'I’m keeping someone’s money',
    note: 'Such as rent to pass on',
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

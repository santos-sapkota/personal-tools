import type { Entry } from '../model/types';
import { describeEntry } from '../rules/describe';
import { useMoney } from './MoneyContext';

/** Gives a function that says how an entry reads in a list. */
export function useDescribeEntry() {
  const { accountName, summary } = useMoney();
  const isHeld = (person: string, topic: string) =>
    summary.personBalances.some(
      (balance) => balance.person === person && balance.topic === topic && balance.isHeld,
    );
  return (entry: Entry) => describeEntry(entry, { accountName, isHeld });
}

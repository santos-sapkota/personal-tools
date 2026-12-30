import type { EntryDraft } from '../forms/entry/draft';
import type { Account, Entry, MoneyData } from '../model/types';
import { topicOf, type PersonBalance, type Summary } from '../rules/summary';

/** Starts a repayment that clears a balance, using the account most likely to be the right one. */
export function settleDraft(
  data: MoneyData,
  summary: Summary,
  { person, topic, currency, amount }: PersonBalance,
): Partial<EntryDraft> {
  const text = String(Math.abs(amount));
  const draft: Partial<EntryDraft> = {
    type: 'repayment',
    direction: amount > 0 ? 'in' : 'out',
    person,
    topic,
    debtCurrency: currency,
    debtAmount: text,
  };

  const fits = (account: Account) =>
    !account.hidden &&
    account.currency === currency &&
    account.kind !== 'credit' &&
    account.kind !== 'shares';
  const choices = data.accounts.filter(fits);
  const balanceOf = (account: Account) => summary.accountBalances.get(account.id) ?? 0;

  const account =
    lastUsedFor(data.entries, person, topic, choices) ??
    choices.toSorted((a, b) => balanceOf(b) - balanceOf(a))[0];
  return account ? { ...draft, accountId: account.id, amount: text } : draft;
}

/** The account this matter last used, so rent is passed on from where it arrived. */
function lastUsedFor(entries: Entry[], person: string, topic: string, choices: Account[]) {
  for (const entry of entries) {
    if (!('accountId' in entry) || topicOf(entry) !== topic) continue;
    const isWithPerson =
      ('person' in entry && entry.person === person) ||
      (entry.type === 'sharedBill' && entry.shares.some((share) => share.person === person));
    const account = choices.find((account) => account.id === entry.accountId);
    if (isWithPerson && account) return account;
  }
  return undefined;
}

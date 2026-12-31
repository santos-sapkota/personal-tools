import { OpeningRow } from '../../../shared/components/Rows';
import { accountEntriesAddress } from '../addresses';
import type { Account } from '../model/types';
import { useOpenForm } from '../state/FormsContext';
import { useMoney } from '../state/MoneyContext';

/** An account on Home. Opens to show its limits and what you can do with it. */
export function AccountRow({ account }: { account: Account }) {
  const { summary, money } = useMoney();
  const openForm = useOpenForm();
  const { id, kind, currency } = account;
  const balance = summary.accountBalances.get(id) ?? 0;
  const owes = kind === 'credit' && balance < 0;

  const moveInto = (amount = '') =>
    openForm({ form: 'entry', draft: { type: 'transfer', toAccountId: id, amount } });

  return (
    <OpeningRow
      title={account.name}
      value={money(owes ? -balance : balance, currency)}
      valueNote={owes ? 'you owe' : undefined}
    >
      <AccountNotes account={account} balance={balance} />
      <div className="buttons">
        {kind === 'credit' && (
          <button onClick={() => moveInto(owes ? String(-balance) : '')}>Pay bill</button>
        )}
        {kind === 'dollar' && (
          <>
            <button onClick={() => moveInto()}>Load</button>
            <button onClick={() => openForm({ form: 'dollarRate' })}>Dollar rate</button>
          </>
        )}
        <button onClick={() => (location.hash = accountEntriesAddress(id))}>See history</button>
        <button onClick={() => openForm({ form: 'account', account })}>Edit</button>
      </div>
    </OpeningRow>
  );
}

function AccountNotes({ account, balance }: { account: Account; balance: number }) {
  const { data, summary, money } = useMoney();
  const { kind, currency, limit, dueDay } = account;
  const { dollarRate, mainCurrency } = data.settings;

  if (kind === 'credit') {
    return (
      <>
        {limit && (
          <p>
            {money(limit + Math.min(0, balance), currency)} of {money(limit, currency)} limit left
          </p>
        )}
        {dueDay && balance < 0 && <p>{dueText(dueDay)}</p>}
      </>
    );
  }
  if (kind === 'dollar') {
    const loaded = summary.loadedThisYear.get(account.id) ?? 0;
    return (
      <>
        {dollarRate && currency !== mainCurrency && <p>About {money(balance * dollarRate)}</p>}
        {limit && (
          <p>
            {money(loaded, currency)} of {money(limit, currency)} loaded this year
          </p>
        )}
      </>
    );
  }
  if (kind === 'shares') {
    return <p>Counted at the price you paid, and kept out of “In your accounts”.</p>;
  }
  return null;
}

/** "Due in 3 days", counting to the next time the due day comes round. */
function dueText(dueDay: number): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueIn = (month: number) => {
    const lastDay = new Date(now.getFullYear(), month + 1, 0).getDate();
    return new Date(now.getFullYear(), month, Math.min(dueDay, lastDay));
  };
  const thisMonth = dueIn(now.getMonth());
  const due = thisMonth < today ? dueIn(now.getMonth() + 1) : thisMonth;
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);

  if (days === 0) return 'Due today';
  return `Due in ${days} ${days === 1 ? 'day' : 'days'}`;
}

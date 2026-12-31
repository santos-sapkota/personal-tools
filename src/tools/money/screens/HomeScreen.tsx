import { SumLine } from '../../../shared/components/Figures';
import { Icon } from '../../../shared/components/Icon';
import { OpeningRow, RowGroup } from '../../../shared/components/Rows';
import { thisMonth } from '../../../shared/dates';
import { ADDRESS } from '../addresses';
import { EntryRow } from '../components/EntryRow';
import { PiggyBank } from '../components/PiggyBank';
import type { EntryType } from '../model/types';
import { emptyMonth } from '../rules/summary';
import { useOpenForm } from '../state/FormsContext';
import { useMoney } from '../state/MoneyContext';
import { AccountRow } from './AccountRow';
import { HomeNotices } from './HomeNotices';
import { SetupScreen } from './SetupScreen';

const LATEST = 3;

export function HomeScreen() {
  const { data } = useMoney();
  const openForm = useOpenForm();
  if (!data.accounts.length) return <SetupScreen />;

  const shown = data.accounts.filter((account) => !account.hidden);
  const hidden = data.accounts.filter((account) => account.hidden);

  return (
    <main className="screen">
      <HomeNotices />
      <Totals />
      <AfterDebts />
      <AddButtons />

      {data.entries.length > 0 && (
        <>
          <div className="section-title with-link">
            <h2>Latest</h2>
            <a href={ADDRESS.entries}>See all</a>
          </div>
          {data.entries.slice(0, LATEST).map((entry) => (
            <EntryRow key={entry.id} entry={entry} />
          ))}
        </>
      )}

      <h2 className="section-title">Accounts</h2>
      {shown.map((account) => (
        <AccountRow key={account.id} account={account} />
      ))}
      {hidden.length > 0 && (
        <RowGroup title={`Hidden accounts (${hidden.length})`}>
          {hidden.map((account) => (
            <AccountRow key={account.id} account={account} />
          ))}
        </RowGroup>
      )}
      <button className="link" onClick={() => openForm({ form: 'account' })}>
        Add account
      </button>
    </main>
  );
}

function Totals() {
  const { data, summary, wholeMoney } = useMoney();
  const month = summary.months.get(thisMonth()) ?? emptyMonth();
  const shareKept = month.income > 0 ? Math.min(1, Math.max(0, month.kept / month.income)) : 0;

  return (
    <div className="totals">
      <div>
        <p>In your accounts</p>
        <b className="number">{wholeMoney(summary.standing.inAccounts)}</b>
        <p className="soft">{wholeMoney(month.spent)} spent this month</p>
      </div>
      <PiggyBank share={shareKept} entryCount={data.entries.length} />
    </div>
  );
}

/** What would be left if every debt was paid today. Opens to show the sum. */
function AfterDebts() {
  const { summary, money, wholeMoney } = useMoney();
  const { standing } = summary;
  const hasMore = standing.owedToMe > 0 || standing.shares > 0;

  return (
    <OpeningRow title="Yours after debts" value={wholeMoney(standing.reallyMine)}>
      <div>
        <SumLine label="In your accounts" value={money(standing.inAccounts)} />
        {standing.iOwe > 0 && <SumLine label="You owe people" value={money(-standing.iOwe)} />}
        {standing.holding > 0 && (
          <SumLine label="You’re keeping for others" value={money(-standing.holding)} />
        )}
        {standing.cardDebt > 0 && (
          <SumLine label="Credit cards to pay" value={money(-standing.cardDebt)} />
        )}
        <SumLine isTotal label="Yours after debts" value={money(standing.reallyMine)} />
        {standing.owedToMe > 0 && (
          <SumLine label="People owe you" value={`+ ${money(standing.owedToMe)}`} />
        )}
        {standing.shares > 0 && (
          <SumLine label="Shares, at the price you paid" value={`+ ${money(standing.shares)}`} />
        )}
        {hasMore && (
          <SumLine isTotal label="With those included" value={money(standing.altogether)} />
        )}
      </div>
    </OpeningRow>
  );
}

/** The two most common entries are one tap away. The rest are behind "Other". */
function AddButtons() {
  const openForm = useOpenForm();
  const add = (type?: EntryType) => openForm({ form: 'entry', draft: type && { type } });
  return (
    <div className="add-buttons">
      <button className="primary" onClick={() => add('expense')}>
        <Icon name="out" /> Spent
      </button>
      <button onClick={() => add('income')}>
        <Icon name="in" /> Received
      </button>
      <button onClick={() => add()}>
        <Icon name="more" /> Other
      </button>
    </div>
  );
}

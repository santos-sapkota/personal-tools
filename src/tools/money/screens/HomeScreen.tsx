import { SumLine } from '../../../shared/components/Figures';
import { RowGroup } from '../../../shared/components/Rows';
import { thisMonth } from '../../../shared/dates';
import { PiggyBank } from '../components/PiggyBank';
import { emptyMonth } from '../rules/summary';
import { useOpenForm } from '../state/FormsContext';
import { useMoney } from '../state/MoneyContext';
import { AccountRow } from './AccountRow';
import { HomeNotices } from './HomeNotices';
import { SetupScreen } from './SetupScreen';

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
      <ReallyYoursBreakdown />
      <button className="primary add-entry" onClick={() => openForm({ form: 'entry' })}>
        Add entry
      </button>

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
  const { standing } = summary;
  const month = summary.months.get(thisMonth()) ?? emptyMonth();
  const shareKept = month.income > 0 ? Math.min(1, Math.max(0, month.kept / month.income)) : 0;

  return (
    <div className="totals">
      <div>
        <div className="totals-pair">
          <p>
            <span className="soft">In accounts</span>
            <b className="number">{wholeMoney(standing.inAccounts)}</b>
          </p>
          <p className="really-yours">
            <span className="soft">Really yours</span>
            <b className="number">{wholeMoney(standing.reallyMine)}</b>
          </p>
        </div>
        <p className="soft">{wholeMoney(month.spent)} spent this month</p>
      </div>
      <PiggyBank share={shareKept} entryCount={data.entries.length} />
    </div>
  );
}

function ReallyYoursBreakdown() {
  const { summary, money } = useMoney();
  const { standing } = summary;
  const hasMore = standing.owedToMe > 0 || standing.shares > 0;

  return (
    <details className="breakdown">
      <summary>How “Really yours” is worked out</summary>
      <SumLine label="In accounts" value={money(standing.inAccounts)} />
      {standing.iOwe > 0 && <SumLine label="You owe people" value={money(-standing.iOwe)} />}
      {standing.holding > 0 && (
        <SumLine label="You’re holding for others" value={money(-standing.holding)} />
      )}
      {standing.cardDebt > 0 && (
        <SumLine label="Credit cards to pay" value={money(-standing.cardDebt)} />
      )}
      <SumLine isTotal label="Really yours" value={money(standing.reallyMine)} />
      {standing.owedToMe > 0 && (
        <SumLine label="People owe you" value={`+ ${money(standing.owedToMe)}`} />
      )}
      {standing.shares > 0 && (
        <SumLine label="Shares, at the price you paid" value={`+ ${money(standing.shares)}`} />
      )}
      {hasMore && (
        <SumLine isTotal label="With those included" value={money(standing.altogether)} />
      )}
    </details>
  );
}

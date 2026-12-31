import { messageFor } from '../../../shared/components/FormDialog';
import { ButtonRow, Row } from '../../../shared/components/Rows';
import { useToast } from '../../../shared/components/Toast';
import { formatDay, today } from '../../../shared/dates';
import { newId } from '../../../shared/ids';
import { ADDRESS } from '../addresses';
import { GENERAL_TOPIC } from '../model/choices';
import type { Entry, OldBalance } from '../model/types';
import { effectOf } from '../rules/effects';
import { topicOf, type PersonBalance } from '../rules/summary';
import { useOpenForm } from '../state/FormsContext';
import { useMoney } from '../state/MoneyContext';
import { useDescribeEntry } from '../state/useDescribeEntry';
import { entryChange, entryKey } from '../storage/items';
import { settleDraft } from './settleDraft';

/** Everything between me and one person: what is open for each topic, then the history. */
export function PersonScreen({ person }: { person: string }) {
  const { summary } = useMoney();
  const openForm = useOpenForm();
  const open = summary.personBalances.filter(
    (balance) => balance.person === person && balance.amount !== 0,
  );

  return (
    <main className="screen">
      <a className="back-link" href={ADDRESS.people}>
        ‹ People
      </a>
      <div className="screen-title">
        <h1>{person}</h1>
        <button onClick={() => openForm({ form: 'rename', person })}>Rename</button>
      </div>
      {open.length === 0 && <p className="soft">All settled.</p>}
      {open.map((balance) => (
        <OpenBalance key={balance.topic + balance.currency} balance={balance} />
      ))}
      <h2 className="section-title">History</h2>
      <History person={person} />
    </main>
  );
}

function OpenBalance({ balance }: { balance: PersonBalance }) {
  const { data, summary, money, save } = useMoney();
  const openForm = useOpenForm();
  const showToast = useToast();
  const { person, topic, currency, amount } = balance;
  const isHolding = balance.isHeld && amount < 0;

  /** Ends the debt with an entry that cancels it out, without moving any money. */
  async function closeWithoutPaying() {
    const closing: OldBalance = {
      id: newId(),
      type: 'oldBalance',
      reason: 'closed',
      direction: amount > 0 ? 'out' : 'in',
      amount: Math.abs(amount),
      person,
      topic,
      currency,
      dollarRate: currency === data.settings.mainCurrency ? null : data.settings.dollarRate,
      date: today(),
      createdAt: Date.now(),
      note: '',
    };
    try {
      await save([entryChange(closing)]);
      showToast({
        message: 'Settled. No account changed.',
        action: {
          label: 'Undo',
          run: () => void save([{ key: entryKey(closing.id), value: null }]),
        },
      });
    } catch (problem) {
      showToast({ message: messageFor(problem) });
    }
  }

  const status = isHolding ? 'You’re keeping this' : amount > 0 ? 'They owe you' : 'You owe them';
  const paid = isHolding ? 'I passed it on' : amount > 0 ? 'They paid me' : 'I paid them';
  return (
    <>
      <Row
        title={topic === GENERAL_TOPIC ? status : topic}
        note={topic === GENERAL_TOPIC ? undefined : status}
        value={money(Math.abs(amount), currency)}
      />
      <div className="buttons balance-buttons">
        <button
          onClick={() => openForm({ form: 'entry', draft: settleDraft(data, summary, balance) })}
        >
          {paid}
        </button>
        <button className="link" onClick={closeWithoutPaying}>
          Settle without paying
        </button>
      </div>
    </>
  );
}

interface HistoryLine {
  key: string;
  entry: Entry;
  topic: string;
  currency: string;
  change: number;
}

function History({ person }: { person: string }) {
  const { data, money } = useMoney();
  const openForm = useOpenForm();
  const describe = useDescribeEntry();

  return historyOf(person, data.entries).map((line) => (
    <ButtonRow
      key={line.key}
      title={describe(line.entry).title}
      note={[formatDay(line.entry.date), line.topic !== GENERAL_TOPIC && line.topic]
        .filter(Boolean)
        .join(', ')}
      value={(line.change > 0 ? '+' : '−') + money(Math.abs(line.change), line.currency)}
      onClick={() => openForm({ form: 'entry', draft: { original: line.entry } })}
    />
  ));
}

function historyOf(person: string, entries: Entry[]): HistoryLine[] {
  return entries.flatMap((entry) =>
    effectOf(entry)
      .people.filter((change) => change.person === person)
      .map(({ currency, change }, index) => ({
        key: `${entry.id}-${index}`,
        entry,
        topic: topicOf(entry),
        currency,
        change,
      })),
  );
}

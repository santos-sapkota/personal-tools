import { LinkRow, RowGroup } from '../../../shared/components/Rows';
import { Screen } from '../../../shared/components/Screen';
import { round2, sum } from '../../../shared/numbers';
import { personAddress } from '../addresses';
import { GENERAL_TOPIC } from '../model/choices';
import { toMainCurrency } from '../rules/effects';
import type { PersonBalance } from '../rules/summary';
import { useOpenForm } from '../state/FormsContext';
import { useMoney } from '../state/MoneyContext';

interface PersonTotal {
  person: string;
  /** Everything open with them, in the main currency. */
  total: number;
  open: PersonBalance[];
}

export function PeopleScreen() {
  const { data, summary, money } = useMoney();
  const openForm = useOpenForm();
  const { owedToMe, iOwe, holding } = summary.standing;

  const names = [...new Set(summary.personBalances.map((balance) => balance.person))];
  const people = names.map((person): PersonTotal => {
    const open = summary.personBalances.filter(
      (balance) => balance.person === person && balance.amount !== 0,
    );
    const amounts = open.map(({ amount, currency }) =>
      toMainCurrency(data.settings, amount, currency),
    );
    return { person, open, total: round2(sum(amounts)) };
  });
  const active = people
    .filter((person) => person.open.length)
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
  const settled = people.filter((person) => !person.open.length);
  const holdingText = holding ? ` and hold ${money(holding)} for others` : '';

  return (
    <Screen
      title="People"
      action={
        <button
          disabled={!data.accounts.length}
          onClick={() => openForm({ form: 'entry', draft: { type: 'lent' } })}
        >
          Add
        </button>
      }
    >
      <p className="soft">
        {people.length
          ? `You’re owed ${money(owedToMe)}. You owe ${money(iOwe)}${holdingText}.`
          : 'People you lend to, borrow from, split bills with or hold money for will appear here.'}
      </p>
      {active.map((person) => (
        <PersonRow key={person.person} {...person} />
      ))}
      {settled.length > 0 && (
        <RowGroup title={`Settled (${settled.length})`}>
          {settled.map((person) => (
            <PersonRow key={person.person} {...person} />
          ))}
        </RowGroup>
      )}
    </Screen>
  );
}

function PersonRow({ person, total, open }: PersonTotal) {
  const { money } = useMoney();
  const topics = open.map((balance) => balance.topic).filter((topic) => topic !== GENERAL_TOPIC);
  return (
    <LinkRow
      href={personAddress(person)}
      title={person}
      note={[...new Set(topics)].join(', ')}
      value={money(Math.abs(total))}
      valueNote={statusOf(total, open)}
    />
  );
}

function statusOf(total: number, open: PersonBalance[]): string {
  if (!open.length) return 'settled';
  if (total > 0) return 'owes you';
  if (total < 0) return open.every((balance) => balance.isHeld) ? 'you hold' : 'you owe';
  return 'evens out';
}

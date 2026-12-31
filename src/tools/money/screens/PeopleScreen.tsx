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
  const groups = GROUPS.map(({ title, holds }) => ({ title, people: active.filter(holds) }));

  return (
    <Screen
      title="People"
      action={
        <button disabled={!data.accounts.length} onClick={() => openForm({ form: 'entry' })}>
          Add
        </button>
      }
    >
      {people.length === 0 && (
        <p className="soft">
          People you lend to, borrow from, split bills with or keep money for will appear here.
        </p>
      )}
      {groups.map(
        ({ title, people }) =>
          people.length > 0 && (
            <section key={title}>
              <div className="group-heading">
                <h2>{title}</h2>
                <b className="number">
                  {money(sum(people.map((person) => Math.abs(person.total))))}
                </b>
              </div>
              {people.map((person) => (
                <PersonRow key={person.person} {...person} />
              ))}
            </section>
          ),
      )}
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

/** Each person is in one group, by what their open matters add up to. */
const isHolding = ({ total, open }: PersonTotal) =>
  total < 0 && open.every((balance) => balance.isHeld);
const GROUPS = [
  { title: 'They owe you', holds: ({ total }: PersonTotal) => total > 0 },
  { title: 'You owe them', holds: (person: PersonTotal) => person.total < 0 && !isHolding(person) },
  { title: 'You’re keeping for them', holds: isHolding },
  { title: 'Evens out', holds: ({ total }: PersonTotal) => total === 0 },
];

function PersonRow({ person, total, open }: PersonTotal) {
  const { money } = useMoney();
  const topics = open.map((balance) => balance.topic).filter((topic) => topic !== GENERAL_TOPIC);
  return (
    <LinkRow
      href={personAddress(person)}
      title={person}
      note={[...new Set(topics)].join(', ')}
      value={money(Math.abs(total))}
    />
  );
}

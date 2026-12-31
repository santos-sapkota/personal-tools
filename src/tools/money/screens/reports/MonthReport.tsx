import { useState } from 'react';
import { Stepper } from '../../../../shared/components/Choosers';
import { SelectField } from '../../../../shared/components/Fields';
import { Bar, SumLine } from '../../../../shared/components/Figures';
import { addMonths, formatMonth } from '../../../../shared/dates';
import { whoChoices } from '../../forms/entry/draft';
import { spendingByCategory } from '../../rules/reports';
import { emptyMonth } from '../../rules/summary';
import { useOpenForm } from '../../state/FormsContext';
import { useMoney } from '../../state/MoneyContext';

const SHOWN_AT_FIRST = 6;

interface Props {
  month: string;
  onMonthChange: (month: string) => void;
}

/** One month: what came in, and spending by category against any budgets. */
export function MonthReport({ month, onMonthChange }: Props) {
  const { data, summary, money, wholeMoney } = useMoney();
  const openForm = useOpenForm();
  const [person, setPerson] = useState('');

  const totals = summary.months.get(month) ?? emptyMonth();

  const spending = spendingByCategory(data, month, person || null);
  // Budgets are for everyone together, so they don't apply to one person's spending.
  const budgets = new Map(
    person ? [] : data.settings.budgets.map(({ category, amount }) => [category, amount]),
  );
  const categories = [...new Set([...spending.keys(), ...budgets.keys()])]
    .map((name) => ({ name, spent: spending.get(name) ?? 0, budget: budgets.get(name) }))
    .sort((a, b) => b.spent - a.spent);
  const largest = Math.max(1, ...categories.map((category) => category.spent));

  const bars = categories.map(({ name, spent, budget }) => (
    <Bar
      key={name}
      label={name}
      value={money(spent)}
      extra={budget && `of ${money(budget)}`}
      share={spent / (budget ?? largest)}
      highlight={budget !== undefined && spent > budget}
    />
  ));

  return (
    <>
      <Stepper
        label={formatMonth(month)}
        unit="month"
        onStep={(step) => onMonthChange(addMonths(month, step))}
      />
      <div className="month-sum">
        <SumLine label="Came in" value={wholeMoney(totals.income)} />
        <SumLine label="Spent" value={wholeMoney(-totals.spent)} />
        {totals.given > 0 && <SumLine label="Given away" value={wholeMoney(-totals.given)} />}
        <SumLine isTotal label="Left over" value={wholeMoney(totals.kept)} />
      </div>
      <h2 className="section-title">What you spent it on</h2>
      <SelectField
        label="Who it was for"
        options={[['', 'Everyone'], ...whoChoices(data).map((name) => [name, name] as const)]}
        value={person}
        onChange={setPerson}
      />
      <div className="report-bars">
        {bars.slice(0, SHOWN_AT_FIRST)}
        {bars.length > SHOWN_AT_FIRST && (
          <details>
            <summary className="soft">{bars.length - SHOWN_AT_FIRST} more</summary>
            {bars.slice(SHOWN_AT_FIRST)}
          </details>
        )}
        {bars.length === 0 && <p className="soft">No spending in this month.</p>}
      </div>
      <button className="link" onClick={() => openForm({ form: 'budgets' })}>
        Set budgets
      </button>
    </>
  );
}

import { addMonths, formatMonth, formatShortMonth } from '../../../../shared/dates';
import { emptyMonth } from '../../rules/summary';
import { useMoney } from '../../state/MoneyContext';

interface Props {
  lastMonth: string;
  onOpenMonth: (month: string) => void;
}

/** Income against spending for six months, as a chart and a table. */
export function SixMonthsReport({ lastMonth, onOpenMonth }: Props) {
  const { summary, wholeMoney } = useMoney();
  const months = [-5, -4, -3, -2, -1, 0].map((step) => {
    const month = addMonths(lastMonth, step);
    return { month, ...(summary.months.get(month) ?? emptyMonth()) };
  });
  const highest = Math.max(1, ...months.flatMap(({ income, spent }) => [income, spent]));
  const height = (amount: number) => ({ height: `${(amount / highest) * 100}%` });
  const plain = (amount: number) => Math.round(amount).toLocaleString('en-IN');

  return (
    <>
      <p className="soft">Income in grey, spending in pink. Tap a month to open it.</p>
      <div className="month-chart">
        {months.map(({ month, income, spent }) => (
          <button
            key={month}
            onClick={() => onOpenMonth(month)}
            aria-label={`${formatMonth(month)}: income ${wholeMoney(income)}, spending ${wholeMoney(spent)}`}
          >
            <span className="month-columns">
              <span className="income" style={height(income)} />
              <span className="spent" style={height(spent)} />
            </span>
            {formatShortMonth(month)}
          </button>
        ))}
      </div>
      <details>
        <summary className="soft">See the amounts</summary>
        <table>
          <thead>
            <tr>
              <th>Month</th>
              <th>Income</th>
              <th>Spent</th>
              <th>Given</th>
              <th>Kept</th>
            </tr>
          </thead>
          <tbody>
            {months.toReversed().map(({ month, income, spent, given, kept }) => (
              <tr key={month}>
                <td>
                  {formatShortMonth(month)} {month.slice(0, 4)}
                </td>
                <td>{plain(income)}</td>
                <td>{plain(spent)}</td>
                <td>{plain(given)}</td>
                <td>{plain(kept)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

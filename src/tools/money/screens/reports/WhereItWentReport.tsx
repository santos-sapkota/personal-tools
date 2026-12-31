import { useState } from 'react';
import { Stepper } from '../../../../shared/components/Choosers';
import { SelectField } from '../../../../shared/components/Fields';
import { Bar } from '../../../../shared/components/Figures';
import { addMonths, formatMonth, thisYear } from '../../../../shared/dates';
import { round2, sum } from '../../../../shared/numbers';
import { PartLines } from '../../components/PartLines';
import { whereItWent, type Flow, type WhereItWent } from '../../rules/whereItWent';
import { useMoney } from '../../state/MoneyContext';

type Span = 'month' | 'year' | 'all';

interface Props {
  month: string;
  onMonthChange: (month: string) => void;
}

/** Follows the money: everything that came in, and everywhere it went. */
export function WhereItWentReport({ month, onMonthChange }: Props) {
  const { data, wholeMoney } = useMoney();
  const [span, setSpan] = useState<Span>('month');
  const [year, setYear] = useState(thisYear());

  const start = { month, year: `${year}-`, all: '' }[span];
  const result = whereItWent(data, (day) => day.startsWith(start));

  return (
    <>
      <SelectField
        label="Period"
        options={[
          ['month', 'One month'],
          ['year', 'One year'],
          ['all', 'Everything so far'],
        ]}
        value={span}
        onChange={setSpan}
      />
      {span === 'month' && (
        <Stepper
          label={formatMonth(month)}
          unit="month"
          onStep={(step) => onMonthChange(addMonths(month, step))}
        />
      )}
      {span === 'year' && (
        <Stepper label={String(year)} unit="year" onStep={(step) => setYear(year + step)} />
      )}

      {result.total === 0 ? (
        <p className="soft report-summary">Nothing moved in this period.</p>
      ) : (
        <>
          <p className="headline">{headline(result, wholeMoney)}</p>
          <p className="soft small">Tap a line to see what’s inside.</p>
          <h2 className="section-title">Came in: {wholeMoney(result.total)}</h2>
          {result.cameIn.map((flow) => (
            <FlowLine key={flow.name} flow={flow} total={result.total} />
          ))}
          <h2 className="section-title">Went to: {wholeMoney(result.total)}</h2>
          {result.wentTo.map((flow) => (
            <FlowLine key={flow.name} flow={flow} total={result.total} showPercent />
          ))}
          <details>
            <summary className="soft small">What do the pink bars mean?</summary>
            <p className="soft small">
              Money you still have or used to clear a debt: it went into accounts, savings, shares
              or loans. {notFromIncome(result, wholeMoney)}
            </p>
          </details>
        </>
      )}
    </>
  );
}

function headline({ income, used, kept }: WhereItWent, money: (amount: number) => string) {
  if (income <= 0) return `You used ${money(used)} and had no income in this time.`;
  if (kept < 0) return `You used ${money(-kept)} more than the ${money(income)} you earned.`;
  const percent = Math.round((kept / income) * 100);
  return `Of ${money(income)} you earned, ${money(used)} was used and ${money(kept)} (${percent}%) is still yours.`;
}

/** Explains why the pink bars can add up to more than what was kept from income. */
function notFromIncome({ wentTo, kept }: WhereItWent, money: (amount: number) => string) {
  const putAway = sum(wentTo.filter((flow) => flow.isKept).map((flow) => flow.amount));
  const rest = round2(putAway - Math.max(0, kept));
  if (rest < 1) return '';
  return `${money(rest)} of it came from borrowing, cards, money you hold or what you already had. `;
}

interface FlowLineProps {
  flow: Flow;
  total: number;
  showPercent?: boolean;
}

function FlowLine({ flow, total, showPercent }: FlowLineProps) {
  const { wholeMoney } = useMoney();
  const share = flow.amount / total;
  const percent = share < 0.01 ? 'under 1%' : `${Math.round(share * 100)}%`;
  const bar = (
    <Bar
      label={flow.name}
      value={wholeMoney(flow.amount)}
      extra={showPercent && percent}
      share={share}
      highlight={flow.isKept}
    />
  );
  if (!flow.parts) return bar;
  return (
    <details className="flow">
      <summary>{bar}</summary>
      <PartLines parts={flow.parts} />
    </details>
  );
}

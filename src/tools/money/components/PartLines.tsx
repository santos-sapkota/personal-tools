import { SumLine } from '../../../shared/components/Figures';
import { useMoney } from '../state/MoneyContext';

/** What a total is made of, largest first. Leaves out anything that rounds to nothing. */
export function PartLines({ parts }: { parts: Map<string, number> }) {
  const { wholeMoney } = useMoney();
  const lines = [...parts].filter(([, amount]) => Math.round(amount)).sort((a, b) => b[1] - a[1]);
  return (
    <div>
      {lines.map(([name, amount]) => (
        <SumLine key={name} label={name} value={wholeMoney(amount)} />
      ))}
    </div>
  );
}

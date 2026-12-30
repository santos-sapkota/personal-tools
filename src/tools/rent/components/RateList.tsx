import { ButtonRow, OpeningRow } from '../../../shared/components/Rows';
import { formatNepaliMonth, thisNepaliMonth } from '../../../shared/nepaliDates';
import { RateForm } from '../forms/RateForm';
import { RATE_NAMES } from '../model/choices';
import type { RateKind } from '../model/types';
import { rateIn } from '../rules/bills';
import { useOpenForm } from '../state/FormsContext';
import { useRent } from '../state/RentContext';
import { rupees } from './rupees';

/** One kind of rate: what it is now, opening to show every change. */
export function RateList({ kind, tenantId }: { kind: RateKind; tenantId?: string }) {
  const { data } = useRent();
  const openForm = useOpenForm();
  const rates = data.rates.filter(
    (rate) => rate.kind === kind && rate.tenantId === (tenantId ?? null),
  );
  const show = (amount: number) => (kind === 'vat' ? `${amount}%` : rupees(amount));
  const add = () =>
    openForm((onClose) => <RateForm kind={kind} tenantId={tenantId} onClose={onClose} />);

  if (!rates.length) return <ButtonRow title={RATE_NAMES[kind]} value="Set" onClick={add} />;
  return (
    <OpeningRow
      title={RATE_NAMES[kind]}
      value={show(rateIn(data, kind, thisNepaliMonth(), tenantId))}
    >
      <div>
        {[...rates].reverse().map((rate) => (
          <ButtonRow
            key={rate.id}
            title={`From ${formatNepaliMonth(rate.from)}`}
            value={show(rate.amount)}
            onClick={() =>
              openForm((onClose) => (
                <RateForm kind={kind} tenantId={tenantId} rate={rate} onClose={onClose} />
              ))
            }
          />
        ))}
      </div>
      <button onClick={add}>Add a new rate</button>
    </OpeningRow>
  );
}

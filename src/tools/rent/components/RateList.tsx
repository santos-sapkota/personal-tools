import type { ReactNode } from 'react';
import { ButtonRow, OpeningRow } from '../../../shared/components/Rows';
import { formatNepaliMonth, thisNepaliMonth } from '../../../shared/nepaliDates';
import { RateForm } from '../forms/RateForm';
import { TYPE_NAMES } from '../model/choices';
import type { ChargeType, Rate } from '../model/types';
import { rateIn } from '../rules/prices';
import { useOpenForm } from '../state/FormsContext';
import { useRent } from '../state/RentContext';
import { rupees } from './rupees';

interface Props {
  title: string;
  /** A charge's id, or "rent". */
  chargeId: string;
  /** Only for rent. */
  tenantId?: string;
  /** The type for its first rate. */
  usualType: ChargeType;
  /** Shown under the title. */
  note?: string;
  /** More buttons, shown after "Add a new rate". */
  children?: ReactNode;
}

/** What something costs now, opening to show every change. */
export function RateList({ title, chargeId, tenantId, usualType, note, children }: Props) {
  const { data } = useRent();
  const openForm = useOpenForm();
  const rates = data.rates.filter(
    (rate) => rate.chargeId === chargeId && rate.tenantId === (tenantId ?? null),
  );
  const current = rateIn(data, chargeId, thisNepaliMonth(), tenantId);
  const open = (rate?: Rate) =>
    openForm((onClose) => (
      <RateForm
        title={title}
        chargeId={chargeId}
        tenantId={tenantId}
        usualType={(current ?? rates.at(-1))?.type ?? usualType}
        rate={rate}
        onClose={onClose}
      />
    ));

  return (
    <OpeningRow title={title} note={note} value={current ? priceText(current) : 'Not set'}>
      {rates.length > 0 && (
        <div>
          {[...rates].reverse().map((rate) => (
            <ButtonRow
              key={rate.id}
              title={`From ${formatNepaliMonth(rate.from)}`}
              note={tenantId ? undefined : TYPE_NAMES[rate.type]}
              value={priceText(rate)}
              onClick={() => open(rate)}
            />
          ))}
        </div>
      )}
      <div className="buttons">
        <button onClick={() => open()}>{rates.length ? 'Add a new rate' : 'Set the rate'}</button>
        {children}
      </div>
    </OpeningRow>
  );
}

const priceText = ({ type, amount }: Rate) => (type === 'percent' ? `${amount}%` : rupees(amount));

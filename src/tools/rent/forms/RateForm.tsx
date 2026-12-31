import { useState } from 'react';
import { AmountField } from '../../../shared/components/Fields';
import { FormDialog, messageFor } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { thisNepaliMonth } from '../../../shared/nepaliDates';
import { RENT } from '../model/choices';
import type { ChargeType, Rate } from '../model/types';
import { useRent } from '../state/RentContext';
import { deletion, newRate, rateChange } from '../storage/items';
import { MonthField, monthDraft, readMonth } from './MonthField';
import { RateFields } from './RateFields';
import { readNumber } from './readNumber';

interface Props {
  title: string;
  /** A charge's id, or "rent". */
  chargeId: string;
  /** Only for rent. */
  tenantId?: string;
  /** The type to start with when adding a rate. */
  usualType: ChargeType;
  /** The rate to correct, or nothing to add one. */
  rate?: Rate;
  onClose: () => void;
}

export function RateForm({ title, chargeId, tenantId, usualType, rate, onClose }: Props) {
  const { save } = useRent();
  const showToast = useToast();
  const [type, setType] = useState(rate?.type ?? usualType);
  const [amount, setAmount] = useState(String(rate?.amount ?? ''));
  const [from, setFrom] = useState(monthDraft(rate?.from ?? thisNepaliMonth()));

  async function submit() {
    const newAmount = readNumber(amount, 'Enter the rate.');
    const changed = newRate(chargeId, type, readMonth(from), newAmount, tenantId);
    // Moving it to another month makes a new rate, so the old one goes.
    const isMoved = rate && rate.id !== changed.id;
    await save([...(isMoved ? [deletion(rateChange(rate))] : []), rateChange(changed)]);
    onClose();
  }

  async function remove(rate: Rate) {
    try {
      await save([deletion(rateChange(rate))]);
      onClose();
      showToast({
        message: 'Rate deleted',
        action: { label: 'Undo', run: () => void save([rateChange(rate)]) },
      });
    } catch (problem) {
      showToast({ message: messageFor(problem) });
    }
  }

  return (
    <FormDialog
      title={title}
      submitLabel="Save rate"
      onSubmit={submit}
      onClose={onClose}
      otherButtons={
        rate && (
          <button type="button" onClick={() => remove(rate)}>
            Delete
          </button>
        )
      }
    >
      {chargeId === RENT ? (
        <AmountField label="Rupees a month" value={amount} onChange={setAmount} />
      ) : (
        <RateFields
          chargeId={chargeId}
          type={type}
          onTypeChange={setType}
          amount={amount}
          onAmountChange={setAmount}
        />
      )}
      <MonthField label="Starts from" value={from} onChange={setFrom} />
      <p className="soft small">
        Bills before this month, and bills already paid, stay as they are.
      </p>
    </FormDialog>
  );
}

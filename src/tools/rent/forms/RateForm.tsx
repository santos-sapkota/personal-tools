import { useState } from 'react';
import { AmountField } from '../../../shared/components/Fields';
import { FormDialog, messageFor } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { thisNepaliMonth } from '../../../shared/nepaliDates';
import { RATE_NAMES } from '../model/choices';
import type { Rate, RateKind } from '../model/types';
import { useRent } from '../state/RentContext';
import { deletion, newRate, rateChange } from '../storage/items';
import { MonthField, monthDraft, readMonth } from './MonthField';
import { readNumber } from './readNumber';

interface Props {
  kind: RateKind;
  /** Only for rent. */
  tenantId?: string;
  /** The rate to correct, or nothing to add one. */
  rate?: Rate;
  onClose: () => void;
}

export function RateForm({ kind, tenantId, rate, onClose }: Props) {
  const { save } = useRent();
  const showToast = useToast();
  const [amount, setAmount] = useState(String(rate?.amount ?? ''));
  const [from, setFrom] = useState(monthDraft(rate?.from ?? thisNepaliMonth()));

  async function submit() {
    const changed = newRate(kind, readMonth(from), readNumber(amount, 'Enter the rate.'), tenantId);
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
      title={RATE_NAMES[kind]}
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
      <AmountField
        isMain
        label={kind === 'vat' ? 'Percent' : 'Rupees'}
        value={amount}
        onChange={setAmount}
        hint={kind === 'vat' ? 'Use 0 when there is no VAT.' : undefined}
      />
      <MonthField label="Starts from" value={from} onChange={setFrom} />
      <p className="soft small">
        Bills before this month, and bills already paid, stay as they are.
      </p>
    </FormDialog>
  );
}

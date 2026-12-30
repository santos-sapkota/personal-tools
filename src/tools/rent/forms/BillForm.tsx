import { useState } from 'react';
import { AmountField, SideBySide } from '../../../shared/components/Fields';
import { SumLine } from '../../../shared/components/Figures';
import { FormDialog, FormError, messageFor } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { daysInNepaliMonth, nepaliMonthName, type NepaliMonth } from '../../../shared/nepaliDates';
import { parseAmount, round2 } from '../../../shared/numbers';
import { rupees } from '../components/rupees';
import type { Bill, Tenant } from '../model/types';
import { findWorkedBill, withBill } from '../rules/bills';
import { readingsAround, unusualUnits } from '../rules/readings';
import { useRent } from '../state/RentContext';
import { billChange, billId, deletion } from '../storage/items';
import { readNumber } from './readNumber';

interface Props {
  tenant: Tenant;
  month: NepaliMonth;
  onClose: () => void;
}

/** The two things typed each month: the meter reading and the milk. */
export function BillForm({ tenant, month, onClose }: Props) {
  const { data, save } = useRent();
  const showToast = useToast();
  const saved = data.bills.find((bill) => bill.id === billId(tenant.id, month));
  const { before, after } = readingsAround(data, tenant, month);

  const [reading, setReading] = useState(String(saved?.reading ?? ''));
  const [milk, setMilk] = useState(String(saved?.milkQuantity ?? daysInNepaliMonth(month)));
  const [newMilk, setNewMilk] = useState(String(saved?.milkAtNewPrice?.quantity ?? ''));
  const [newMilkRate, setNewMilkRate] = useState(String(saved?.milkAtNewPrice?.rate ?? ''));

  function readBill(): Bill {
    const newReading = readNumber(reading, 'Enter the meter reading.');
    if (newReading < before) {
      throw new FormError(`The reading can’t be lower than the last one, ${before}.`);
    }
    if (after !== null && newReading > after) {
      throw new FormError(`The reading can’t be higher than the next month’s, ${after}.`);
    }
    const hasNewPrice = tenant.takesMilk && (newMilk.trim() || newMilkRate.trim());
    return {
      id: billId(tenant.id, month),
      tenantId: tenant.id,
      month,
      reading: newReading,
      milkQuantity: tenant.takesMilk ? readNumber(milk, 'Enter the milk, or 0 for none.') : 0,
      milkAtNewPrice: hasNewPrice
        ? {
            quantity: readNumber(newMilk, 'Enter the milk bought at the new price.'),
            rate: readNumber(newMilkRate, 'Enter the new milk price.'),
          }
        : null,
      sharedAt: null, // A changed bill has to be sent again.
      received: null,
      paidRates: null,
    };
  }

  /** What the bill comes to so far, or null while something is still missing. */
  function preview() {
    try {
      return findWorkedBill(withBill(data, readBill()), tenant, month) ?? null;
    } catch {
      return null;
    }
  }
  const worked = preview();

  async function submit() {
    await save([billChange(readBill())]);
    onClose();
  }

  async function remove(bill: Bill) {
    try {
      await save([deletion(billChange(bill))]);
      onClose();
      showToast({
        message: 'Bill deleted',
        action: { label: 'Undo', run: () => void save([billChange(bill)]) },
      });
    } catch (problem) {
      showToast({ message: messageFor(problem) });
    }
  }

  return (
    <FormDialog
      title={`${nepaliMonthName(month)} bill`}
      submitLabel="Save bill"
      onSubmit={submit}
      onClose={onClose}
      otherButtons={
        saved && (
          <button type="button" onClick={() => remove(saved)}>
            Delete
          </button>
        )
      }
    >
      <AmountField
        isMain
        label="Meter reading now"
        value={reading}
        onChange={setReading}
        hint={readingHint()}
      />
      {tenant.takesMilk && (
        <>
          <AmountField
            label="Milk"
            value={milk}
            onChange={setMilk}
            hint={`${nepaliMonthName(month)} has ${daysInNepaliMonth(month)} days. Take off days without milk.`}
          />
          <details open={saved?.milkAtNewPrice != null}>
            <summary className="soft">The milk price changed this month</summary>
            <SideBySide>
              <AmountField label="Milk at new price" value={newMilk} onChange={setNewMilk} />
              <AmountField label="New price" value={newMilkRate} onChange={setNewMilkRate} />
            </SideBySide>
            <p className="soft small">
              Keep only the milk at the old price in the box above, and add the new price to Rates
              from next month.
            </p>
          </details>
        </>
      )}
      {worked && <SumLine isTotal label="Total" value={rupees(worked.due)} />}
    </FormDialog>
  );

  function readingHint(): string {
    const typed = parseAmount(reading);
    if (typed === null || typed < before) return `Last reading ${before}`;
    const units = round2(typed - before);
    const warning = unusualUnits(data, tenant, month, units);
    return `Last reading ${before}, so ${units} units. ${warning ?? ''}`;
  }
}

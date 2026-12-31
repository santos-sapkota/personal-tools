import { useState } from 'react';
import { AmountField, SideBySide } from '../../../shared/components/Fields';
import { SumLine } from '../../../shared/components/Figures';
import { FormDialog, FormError, messageFor } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { daysInNepaliMonth, nepaliMonthName, type NepaliMonth } from '../../../shared/nepaliDates';
import { parseAmount, round2 } from '../../../shared/numbers';
import { rupees } from '../components/rupees';
import type { Bill, Charge, Tenant } from '../model/types';
import { findWorkedBill, withBill } from '../rules/bills';
import { needsReading, pricesIn } from '../rules/prices';
import { readingsAround, unusualUnits } from '../rules/readings';
import { useRent } from '../state/RentContext';
import { billChange, billId, deletion } from '../storage/items';
import { readNumber } from './readNumber';

interface Props {
  tenant: Tenant;
  month: NepaliMonth;
  onClose: () => void;
}

/** A quantity while it is being typed. */
interface QuantityDraft {
  quantity: string;
  newQuantity: string;
  newRate: string;
}

/** What is typed each month: the meter reading, and quantities such as milk. */
export function BillForm({ tenant, month, onClose }: Props) {
  const { data, save } = useRent();
  const showToast = useToast();
  const saved = data.bills.find((bill) => bill.id === billId(tenant.id, month));
  const { before, after } = readingsAround(data, tenant, month);
  const prices = pricesIn(data, tenant, month);
  const hasMeter = needsReading(prices);
  const counted = data.charges.filter((charge) =>
    prices.charges.some((price) => price.chargeId === charge.id && price.type === 'quantity'),
  );

  const [reading, setReading] = useState(String(saved?.reading ?? ''));
  const [drafts, setDrafts] = useState<Record<string, QuantityDraft>>(() =>
    Object.fromEntries(counted.map((charge) => [charge.id, startDraft(charge, month, saved)])),
  );
  // A charge can also arrive from a sync while this is open, and then has no draft yet.
  const draftOf = (charge: Charge) => drafts[charge.id] ?? startDraft(charge, month, saved);
  const change = (charge: Charge, draft: Partial<QuantityDraft>) =>
    setDrafts((all) => ({ ...all, [charge.id]: { ...draftOf(charge), ...draft } }));

  function readBill(): Bill {
    const bill: Bill = {
      id: billId(tenant.id, month),
      tenantId: tenant.id,
      month,
      reading: hasMeter ? readReading() : (saved?.reading ?? before),
      quantities: {},
      atNewPrice: {},
      sharedAt: null, // A changed bill has to be sent again.
      received: null,
      paidPrices: null,
    };
    for (const charge of counted) {
      const { id, name } = charge;
      const { quantity, newQuantity, newRate } = draftOf(charge);
      bill.quantities[id] = readNumber(quantity, `Enter the quantity for ${name}, or 0 for none.`);
      if (!newQuantity.trim() && !newRate.trim()) continue;
      bill.atNewPrice[id] = {
        quantity: readNumber(newQuantity, `Enter the quantity for ${name} at the new price.`),
        rate: readNumber(newRate, `Enter the new price for ${name}.`),
      };
    }
    return bill;
  }

  function readReading(): number {
    const newReading = readNumber(reading, 'Enter the meter reading.');
    if (newReading < before) {
      throw new FormError(`The reading can’t be lower than the last one, ${before}.`);
    }
    if (after !== null && newReading > after) {
      throw new FormError(`The reading can’t be higher than the next month’s, ${after}.`);
    }
    return newReading;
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
      {hasMeter && (
        <AmountField
          isMain
          label="Meter reading now"
          value={reading}
          onChange={setReading}
          hint={readingHint()}
        />
      )}
      {counted.map((charge) => (
        <QuantityFields
          key={charge.id}
          charge={charge}
          month={month}
          draft={draftOf(charge)}
          onChange={(draft) => change(charge, draft)}
        />
      ))}
      {!hasMeter && !counted.length && <p>Nothing to type this month. Everything is fixed.</p>}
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

function startDraft(charge: Charge, month: NepaliMonth, saved?: Bill): QuantityDraft {
  const usual = charge.isDaily ? daysInNepaliMonth(month) : '';
  const atNewPrice = saved?.atNewPrice[charge.id];
  return {
    quantity: String(saved?.quantities[charge.id] ?? usual),
    newQuantity: String(atNewPrice?.quantity ?? ''),
    newRate: String(atNewPrice?.rate ?? ''),
  };
}

interface QuantityFieldsProps {
  charge: Charge;
  month: NepaliMonth;
  draft: QuantityDraft;
  onChange: (draft: Partial<QuantityDraft>) => void;
}

const QuantityFields = ({ charge, month, draft, onChange }: QuantityFieldsProps) => (
  <>
    <AmountField
      label={charge.name}
      value={draft.quantity}
      onChange={(quantity) => onChange({ quantity })}
      hint={
        charge.isDaily
          ? `${nepaliMonthName(month)} has ${daysInNepaliMonth(month)} days. Take off days without any.`
          : 'How many this month.'
      }
    />
    <details open={draft.newQuantity !== '' || undefined}>
      <summary className="soft">The {charge.name.toLowerCase()} price changed this month</summary>
      <SideBySide>
        <AmountField
          label="Quantity at new price"
          value={draft.newQuantity}
          onChange={(newQuantity) => onChange({ newQuantity })}
        />
        <AmountField
          label="New price"
          value={draft.newRate}
          onChange={(newRate) => onChange({ newRate })}
        />
      </SideBySide>
      <p className="soft small">
        Keep only the quantity at the old price in the box above, and add the new price to Rates
        from next month.
      </p>
    </details>
  </>
);

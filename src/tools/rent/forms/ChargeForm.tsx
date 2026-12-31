import { useState } from 'react';
import { TextField } from '../../../shared/components/Fields';
import { FormDialog, FormError, messageFor } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { newId } from '../../../shared/ids';
import { thisNepaliMonth } from '../../../shared/nepaliDates';
import { ELECTRICITY } from '../model/choices';
import type { Charge, ChargeType } from '../model/types';
import { isOnAnyBill } from '../rules/bills';
import { rateIn } from '../rules/prices';
import { newestTenant } from '../rules/tenants';
import { useRent } from '../state/RentContext';
import { chargeChange, deletion, newRate, rateChange, tenantChange } from '../storage/items';
import { CheckField } from './CheckField';
import { CheckList } from './CheckList';
import { MonthChoices } from './MonthChoices';
import { MonthField, monthDraft, readMonth } from './MonthField';
import { RateFields } from './RateFields';
import { readNumber } from './readNumber';

/** Adds something tenants pay for, or changes what it is called and who pays it. */
export function ChargeForm({ charge, onClose }: { charge?: Charge; onClose: () => void }) {
  const { data, save } = useRent();
  const showToast = useToast();
  const payers = data.floors.flatMap((floor) => {
    const tenant = newestTenant(data, floor.id);
    return tenant ? [{ id: tenant.id, name: floor.name, tenant }] : [];
  });

  const [name, setName] = useState(charge?.name ?? '');
  const [noteName, setNoteName] = useState(charge?.noteName ?? '');
  const [type, setType] = useState<ChargeType>(
    (charge && rateIn(data, charge.id, thisNepaliMonth())?.type) ?? 'monthly',
  );
  const [amount, setAmount] = useState('');
  const [from, setFrom] = useState(monthDraft(thisNepaliMonth()));
  const [isDaily, setIsDaily] = useState(charge?.isDaily ?? false);
  const [months, setMonths] = useState(charge?.months ?? []);
  const [paidBy, setPaidBy] = useState(
    payers
      .filter(({ tenant }) => !charge || tenant.chargeIds.includes(charge.id))
      .map(({ id }) => id),
  );

  async function submit() {
    if (!name.trim()) throw new FormError('Give it a name.');
    const saved: Charge = {
      id: charge?.id ?? newId(),
      name: name.trim(),
      noteName: noteName.trim() || name.trim(),
      months,
      isDaily,
      order: charge?.order ?? Date.now(),
    };
    const changes = [chargeChange(saved)];
    if (!charge) {
      const newAmount = readNumber(amount, 'Enter how much it costs.');
      changes.push(rateChange(newRate(saved.id, type, readMonth(from), newAmount)));
    }
    for (const { tenant } of payers) {
      const pays = paidBy.includes(tenant.id);
      if (pays === tenant.chargeIds.includes(saved.id)) continue;
      const others = tenant.chargeIds.filter((id) => id !== saved.id);
      changes.push(tenantChange({ ...tenant, chargeIds: pays ? [...others, saved.id] : others }));
    }
    await save(changes);
    onClose();
  }

  async function remove(charge: Charge) {
    const rates = data.rates.filter((rate) => rate.chargeId === charge.id);
    const removed = [chargeChange(charge), ...rates.map(rateChange)];
    try {
      await save(removed.map(deletion));
      onClose();
      showToast({
        message: `${charge.name} deleted`,
        action: { label: 'Undo', run: () => void save(removed) },
      });
    } catch (problem) {
      showToast({ message: messageFor(problem) });
    }
  }

  const canDelete = charge && charge.id !== ELECTRICITY && !isOnAnyBill(data, charge.id);
  return (
    <FormDialog
      title={charge ? 'Edit item' : 'Add an item'}
      submitLabel={charge ? 'Save item' : 'Add item'}
      onSubmit={submit}
      onClose={onClose}
      otherButtons={
        canDelete && (
          <button type="button" onClick={() => remove(charge)}>
            Delete
          </button>
        )
      }
    >
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        maxLength={40}
        placeholder="Internet"
      />
      {type !== 'percent' && (
        <TextField
          label="Name on the note"
          value={noteName}
          onChange={setNoteName}
          maxLength={40}
          placeholder="इन्टरनेट"
          hint="What the tenant sees. Left empty, it uses the name above."
        />
      )}
      {!charge && (
        <>
          <RateFields
            type={type}
            onTypeChange={setType}
            amount={amount}
            onAmountChange={setAmount}
          />
          <MonthField label="Starts from" value={from} onChange={setFrom} />
        </>
      )}
      {type === 'quantity' && (
        <CheckField
          label="One a day, so start from the days in the month"
          checked={isDaily}
          onChange={setIsDaily}
        />
      )}
      <CheckList label="Who pays" options={payers} value={paidBy} onChange={setPaidBy} />
      <details open={months.length > 0}>
        <summary className="soft">Only in some months</summary>
        <MonthChoices
          label="Choose the months. With none chosen, it is charged every month."
          value={months}
          onChange={setMonths}
        />
      </details>
    </FormDialog>
  );
}

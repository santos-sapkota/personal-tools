import { useState } from 'react';
import { AmountField, SelectField, TextField } from '../../../shared/components/Fields';
import { FormDialog, FormError } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { newId } from '../../../shared/ids';
import { formatNepaliMonth, thisNepaliMonth } from '../../../shared/nepaliDates';
import type { Floor, Tenant } from '../model/types';
import { lastReading } from '../rules/readings';
import { movedOut, newestTenant } from '../rules/tenants';
import { useRent } from '../state/RentContext';
import { floorChange, newRate, rateChange, tenantChange } from '../storage/items';
import { CheckField } from './CheckField';
import { MonthField, monthDraft, readMonth } from './MonthField';
import { readNumber } from './readNumber';

/** Adds a tenant to a floor, or a new floor with its first tenant. */
export function MoveInForm({ floor, onClose }: { floor?: Floor; onClose: () => void }) {
  const { data, saved, save } = useRent();
  const showToast = useToast();
  const leaving = floor && newestTenant(data, floor.id);

  const [floorName, setFloorName] = useState('');
  const [name, setName] = useState('');
  const [rent, setRent] = useState('');
  const [first, setFirst] = useState(monthDraft(thisNepaliMonth()));
  const [half, setHalf] = useState<'full' | 'half'>('full');
  const [reading, setReading] = useState(leaving ? String(lastReading(data, leaving)) : '');
  const [takesMilk, setTakesMilk] = useState(false);

  async function submit() {
    if (!floor && !floorName.trim()) throw new FormError('Name the floor.');
    const firstMonth = readMonth(first);
    const firstIsHalf = half === 'half';
    const newFloor = floor ?? {
      id: newId(),
      name: floorName.trim(),
      solarMonths: [],
      order: Date.now(),
    };
    const tenant: Tenant = {
      id: newId(),
      floorId: newFloor.id,
      name: name.trim(),
      takesMilk,
      firstMonth,
      firstIsHalf,
      lastMonth: null,
      lastIsHalf: false,
      startReading: readNumber(reading, 'Enter the meter reading when they moved in.'),
      startAdvance: 0,
    };
    const changes = [
      floorChange(newFloor),
      tenantChange(tenant),
      rateChange(newRate('rent', firstMonth, readNumber(rent, 'Enter the rent.'), tenant.id)),
    ];
    if (leaving) changes.push(tenantChange(endTenancy(leaving, firstMonth, firstIsHalf)));

    await save(changes, { startedAt: saved.device.startedAt ?? Date.now() });
    onClose();
    showToast({ message: floor ? 'New tenant added' : 'Floor added' });
    // Asks the browser not to clear the records when space runs low.
    void navigator.storage?.persist?.();
  }

  function endTenancy(leaving: Tenant, nextFirst: string, isHalf: boolean): Tenant {
    const ended = movedOut(leaving, nextFirst, isHalf);
    const lastMonth = ended.lastMonth!;
    if (lastMonth < leaving.firstMonth) {
      throw new FormError(
        `The last tenant only moved in during ${formatNepaliMonth(leaving.firstMonth)}. Choose a later month.`,
      );
    }
    const extra = data.bills.find((bill) => bill.tenantId === leaving.id && bill.month > lastMonth);
    if (extra) {
      throw new FormError(
        `The last tenant already has a bill for ${formatNepaliMonth(extra.month)}. Delete it first, or choose a later month.`,
      );
    }
    return ended;
  }

  return (
    <FormDialog
      title={floor ? `New tenant, ${floor.name}` : 'Add a floor'}
      submitLabel={floor ? 'Add tenant' : 'Add floor'}
      onSubmit={submit}
      onClose={onClose}
    >
      {!floor && (
        <TextField
          label="Floor"
          value={floorName}
          onChange={setFloorName}
          maxLength={40}
          placeholder="Ground floor"
        />
      )}
      <TextField
        label="Tenant’s name"
        value={name}
        onChange={setName}
        maxLength={40}
        hint="Optional. It is not shown on the note."
      />
      <AmountField label="Rent for a month" value={rent} onChange={setRent} />
      <MonthField label="First month" value={first} onChange={setFirst} />
      <SelectField
        label="When in the month"
        value={half}
        onChange={setHalf}
        options={[
          ['full', 'At the start of the month'],
          ['half', 'In the middle, so half rent'],
        ]}
      />
      <AmountField
        label="Meter reading when they moved in"
        value={reading}
        onChange={setReading}
        hint={leaving && 'Filled in from the last bill. Change it if the meter has moved since.'}
      />
      <CheckField label="Takes milk" checked={takesMilk} onChange={setTakesMilk} />
    </FormDialog>
  );
}

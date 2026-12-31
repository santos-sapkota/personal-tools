import { useState } from 'react';
import { AmountField, SelectField, TextField } from '../../../shared/components/Fields';
import { FormDialog, FormError } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { newId } from '../../../shared/ids';
import { formatNepaliMonth, thisNepaliMonth } from '../../../shared/nepaliDates';
import { STARTING_CHARGES } from '../model/choices';
import type { Floor, RentData, Tenant } from '../model/types';
import { lastReading } from '../rules/readings';
import { movedOut, newestTenant } from '../rules/tenants';
import { useRent } from '../state/RentContext';
import { chargeChange, floorChange, newRent, rateChange, tenantChange } from '../storage/items';
import { CheckList } from './CheckList';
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
  // On a new house, the usual charges are added along with the first floor.
  const charges = data.charges.length ? data.charges : STARTING_CHARGES;
  const [chargeIds, setChargeIds] = useState(leaving?.chargeIds ?? usualCharges(data));

  async function submit() {
    if (!floor && !floorName.trim()) throw new FormError('Name the floor.');
    const firstMonth = readMonth(first);
    const firstIsHalf = half === 'half';
    const newFloor = floor ?? {
      id: newId(),
      name: floorName.trim(),
      order: Date.now(),
    };
    const tenant: Tenant = {
      id: newId(),
      floorId: newFloor.id,
      name: name.trim(),
      chargeIds,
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
      rateChange(newRent(tenant.id, firstMonth, readNumber(rent, 'Enter the rent.'))),
    ];
    if (!data.charges.length) changes.push(...STARTING_CHARGES.map(chargeChange));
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
      <CheckList label="Pays for" options={charges} value={chargeIds} onChange={setChargeIds} />
    </FormDialog>
  );
}

/** What every other floor pays for. On a new house, everything but milk and solar. */
function usualCharges(data: RentData): string[] {
  const tenants = data.floors.flatMap((floor) => newestTenant(data, floor.id) ?? []);
  if (!tenants.length) return ['extra', 'electricity', 'vat'];
  return data.charges
    .map((charge) => charge.id)
    .filter((id) => tenants.every((tenant) => tenant.chargeIds.includes(id)));
}

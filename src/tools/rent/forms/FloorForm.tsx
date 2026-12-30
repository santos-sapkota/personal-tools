import { useState } from 'react';
import { TextField } from '../../../shared/components/Fields';
import { FormDialog, FormError } from '../../../shared/components/FormDialog';
import { NEPALI_MONTHS } from '../../../shared/nepaliDates';
import type { Floor, Tenant } from '../model/types';
import { useRent } from '../state/RentContext';
import { floorChange, tenantChange } from '../storage/items';
import { CheckField } from './CheckField';

interface Props {
  floor: Floor;
  tenant: Tenant;
  onClose: () => void;
}

/** Corrects a floor and the person living there. */
export function FloorForm({ floor, tenant, onClose }: Props) {
  const { save } = useRent();
  const [floorName, setFloorName] = useState(floor.name);
  const [name, setName] = useState(tenant.name);
  const [takesMilk, setTakesMilk] = useState(tenant.takesMilk);
  const [solarMonths, setSolarMonths] = useState(floor.solarMonths);

  const toggleMonth = (month: number) =>
    setSolarMonths((months) =>
      months.includes(month) ? months.filter((other) => other !== month) : [...months, month],
    );

  async function submit() {
    if (!floorName.trim()) throw new FormError('Name the floor.');
    await save([
      floorChange({ ...floor, name: floorName.trim(), solarMonths }),
      tenantChange({ ...tenant, name: name.trim(), takesMilk }),
    ]);
    onClose();
  }

  return (
    <FormDialog title="Edit floor" submitLabel="Save floor" onSubmit={submit} onClose={onClose}>
      <TextField label="Floor" value={floorName} onChange={setFloorName} maxLength={40} />
      <TextField label="Tenant’s name" value={name} onChange={setName} maxLength={40} />
      <CheckField label="Takes milk" checked={takesMilk} onChange={setTakesMilk} />
      <fieldset className="month-choices">
        <legend>Months with a solar charge</legend>
        {NEPALI_MONTHS.map((month) => (
          <button
            key={month.number}
            type="button"
            aria-pressed={solarMonths.includes(month.number)}
            onClick={() => toggleMonth(month.number)}
          >
            {month.name}
          </button>
        ))}
      </fieldset>
    </FormDialog>
  );
}

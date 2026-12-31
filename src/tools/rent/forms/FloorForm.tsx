import { useState } from 'react';
import { TextField } from '../../../shared/components/Fields';
import { FormDialog, FormError } from '../../../shared/components/FormDialog';
import type { Floor, Tenant } from '../model/types';
import { useRent } from '../state/RentContext';
import { floorChange, tenantChange } from '../storage/items';
import { CheckList } from './CheckList';

interface Props {
  floor: Floor;
  tenant: Tenant;
  onClose: () => void;
}

/** Corrects a floor and the person living there. */
export function FloorForm({ floor, tenant, onClose }: Props) {
  const { data, save } = useRent();
  const [floorName, setFloorName] = useState(floor.name);
  const [name, setName] = useState(tenant.name);
  const [chargeIds, setChargeIds] = useState(tenant.chargeIds);

  async function submit() {
    if (!floorName.trim()) throw new FormError('Name the floor.');
    await save([
      floorChange({ ...floor, name: floorName.trim() }),
      tenantChange({ ...tenant, name: name.trim(), chargeIds }),
    ]);
    onClose();
  }

  return (
    <FormDialog title="Edit floor" submitLabel="Save floor" onSubmit={submit} onClose={onClose}>
      <TextField label="Floor" value={floorName} onChange={setFloorName} maxLength={40} />
      <TextField label="Tenant’s name" value={name} onChange={setName} maxLength={40} />
      <CheckList
        label="Pays for"
        options={data.charges}
        value={chargeIds}
        onChange={setChargeIds}
      />
    </FormDialog>
  );
}

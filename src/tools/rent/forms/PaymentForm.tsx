import { useState } from 'react';
import { AmountField } from '../../../shared/components/Fields';
import { FormDialog } from '../../../shared/components/FormDialog';
import { parseAmount } from '../../../shared/numbers';
import { rupees } from '../components/rupees';
import type { Tenant } from '../model/types';
import type { WorkedBill } from '../rules/bills';
import { pricesIn } from '../rules/prices';
import { useRent } from '../state/RentContext';
import { billChange } from '../storage/items';
import { readNumber } from './readNumber';

interface Props {
  worked: WorkedBill;
  tenant: Tenant;
  onClose: () => void;
}

export function PaymentForm({ worked, tenant, onClose }: Props) {
  const { data, save } = useRent();
  const { bill, due } = worked;
  const [amount, setAmount] = useState(String(Math.max(0, due)));

  async function submit() {
    const received = readNumber(amount, 'Enter the amount you received.');
    const paidPrices = pricesIn(data, tenant, bill.month);
    await save([billChange({ ...bill, received, paidPrices })]);
    onClose();
  }

  return (
    <FormDialog title="Mark as paid" submitLabel="Save payment" onSubmit={submit} onClose={onClose}>
      <AmountField
        isMain
        label="Amount received"
        value={amount}
        onChange={setAmount}
        hint={hintFor((parseAmount(amount) ?? due) - due) || `The bill is ${rupees(due)}.`}
      />
    </FormDialog>
  );
}

function hintFor(difference: number): string {
  if (difference > 0) return `${rupees(difference)} extra comes off the next bill.`;
  if (difference < 0) return `${rupees(-difference)} missing is added to the next bill.`;
  return '';
}

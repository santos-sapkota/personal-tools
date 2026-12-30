import { useState } from 'react';
import { AmountField } from '../../../shared/components/Fields';
import { FormDialog } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { useMoney } from '../state/MoneyContext';
import { settingChanges } from '../storage/items';
import { amountText, requiredAmount } from './readAmount';

export function DollarRateForm({ onClose }: { onClose: () => void }) {
  const { data, save } = useMoney();
  const showToast = useToast();
  const [rate, setRate] = useState(amountText(data.settings.dollarRate));

  async function submit() {
    const dollarRate = requiredAmount(rate, 'Enter how much one dollar costs.');
    await save(settingChanges({ dollarRate }));
    onClose();
    showToast({ message: 'Rate saved' });
  }

  return (
    <FormDialog title="Dollar rate" submitLabel="Save rate" onSubmit={submit} onClose={onClose}>
      <AmountField
        label={`One dollar in ${data.settings.mainCurrency}`}
        value={rate}
        onChange={setRate}
        hint="Each new dollar entry keeps the rate from the day you add it."
      />
    </FormDialog>
  );
}

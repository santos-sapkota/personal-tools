import { useState } from 'react';
import { AmountField, SideBySide } from '../../../shared/components/Fields';
import { FormDialog } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { SPENDING_CATEGORIES } from '../model/choices';
import { useMoney } from '../state/MoneyContext';
import { settingChanges } from '../storage/items';
import { amountText, optionalAmount } from './readAmount';

export function BudgetsForm({ onClose }: { onClose: () => void }) {
  const { data, save } = useMoney();
  const { budgets, mainCurrency } = data.settings;
  const showToast = useToast();
  const [amounts, setAmounts] = useState<Record<string, string>>(
    Object.fromEntries(budgets.map((budget) => [budget.category, amountText(budget.amount)])),
  );

  async function submit() {
    const newBudgets = SPENDING_CATEGORIES.flatMap((category) => {
      const text = amounts[category] ?? '';
      const amount = optionalAmount(text, `Check the budget for ${category}.`);
      return amount ? [{ category, amount }] : [];
    });
    await save(settingChanges({ budgets: newBudgets }));
    onClose();
    showToast({ message: 'Budgets saved' });
  }

  return (
    <FormDialog
      title="Monthly budgets"
      submitLabel="Save budgets"
      onSubmit={submit}
      onClose={onClose}
    >
      <p className="soft">Leave a category empty for no budget. Amounts are in {mainCurrency}.</p>
      <SideBySide>
        {SPENDING_CATEGORIES.map((category) => (
          <AmountField
            key={category}
            label={category}
            value={amounts[category] ?? ''}
            onChange={(text) => setAmounts({ ...amounts, [category]: text })}
          />
        ))}
      </SideBySide>
    </FormDialog>
  );
}

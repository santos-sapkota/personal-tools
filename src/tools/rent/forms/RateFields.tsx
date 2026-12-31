import { AmountField, SelectField } from '../../../shared/components/Fields';
import { ELECTRICITY, TYPE_NAMES } from '../model/choices';
import type { ChargeType } from '../model/types';

interface Props {
  /** Leave out for a new charge. */
  chargeId?: string;
  type: ChargeType;
  onTypeChange: (type: ChargeType) => void;
  amount: string;
  onAmountChange: (amount: string) => void;
}

const LABELS: Record<ChargeType, string> = {
  monthly: 'Rupees a month',
  unit: 'Rupees a unit',
  quantity: 'Rupees each',
  percent: 'Percent',
};

const HINTS: Record<ChargeType, string> = {
  monthly: 'Halved when someone moves in or out mid-month.',
  unit: 'Uses the units from the meter reading.',
  quantity: 'You type the quantity on each bill.',
  percent: 'Added to electricity. Use 0 for none.',
};

/** How something is charged, and how much. */
export const RateFields = ({ chargeId, type, onTypeChange, amount, onAmountChange }: Props) => (
  <>
    <SelectField
      label="How it’s charged"
      value={type}
      onChange={onTypeChange}
      options={typesFor(chargeId).map((one) => [one, TYPE_NAMES[one]] as const)}
    />
    <AmountField label={LABELS[type]} value={amount} onChange={onAmountChange} hint={HINTS[type]} />
  </>
);

/** Percentages are worked out from electricity, so it can't be one itself. */
const typesFor = (chargeId?: string): ChargeType[] =>
  chargeId === ELECTRICITY ? ['unit', 'monthly'] : ['monthly', 'unit', 'quantity', 'percent'];

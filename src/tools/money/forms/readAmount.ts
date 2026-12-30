import { FormError } from '../../../shared/components/FormDialog';
import { parseAmount } from '../../../shared/numbers';

/** An amount that must be there. Stops the form with the message if it isn't above zero. */
export function requiredAmount(text: string, message: string): number {
  const amount = parseAmount(text);
  if (amount === null || amount <= 0) throw new FormError(message);
  return amount;
}

/** An amount that may be left empty. Zero counts as empty. */
export function optionalAmount(text: string, message: string): number | null {
  if (!text.trim()) return null;
  const amount = parseAmount(text);
  if (amount === null || amount < 0) throw new FormError(message);
  return amount || null;
}

export const amountText = (amount: number | null | undefined): string =>
  amount === null || amount === undefined ? '' : String(amount);

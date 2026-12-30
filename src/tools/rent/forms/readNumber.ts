import { FormError } from '../../../shared/components/FormDialog';
import { parseAmount } from '../../../shared/numbers';

/** A number of zero or more. Stops the form with the message if it isn't one. */
export function readNumber(text: string, message: string): number {
  const number = parseAmount(text);
  if (number === null || number < 0) throw new FormError(message);
  return number;
}

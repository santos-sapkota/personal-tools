import { formatMoney } from '../../../shared/numbers';

/** "Rs 25,000" */
export const rupees = (amount: number) => formatMoney(amount, 'NPR');

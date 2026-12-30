import { nepaliMonthName } from '../../../shared/nepaliDates';
import { NOTE_WORDS } from '../model/choices';
import type { WorkedBill } from './bills';

/** The note a tenant receives. */
export interface Note {
  title: string;
  lines: string[];
  total: string;
}

const rupees = (amount: number) => amount.toLocaleString('en-IN');

/**
 * Writes the note in the way it was always typed by hand:
 *   बत्ती (150 - 100) - (50 * 15) = 750 + 5%(37) = 787
 */
export function writeNote(worked: WorkedBill): Note {
  const { milk, solar, advance } = worked;
  const half = worked.isHalfMonth ? ` (${NOTE_WORDS.halfMonth})` : '';
  const lines = [
    `${NOTE_WORDS.rent}${half} - ${rupees(worked.rent)}`,
    `${NOTE_WORDS.extra}${half} - ${rupees(worked.extra)}`,
    electricityLine(worked.electricity),
  ];
  if (solar !== null) lines.push(`${NOTE_WORDS.solar}${half} - ${rupees(solar)}`);
  if (milk.length) lines.push(milkLine(milk));
  if (advance > 0) lines.push(`${NOTE_WORDS.advance} - ${rupees(advance)}`);
  if (advance < 0) lines.push(`${NOTE_WORDS.owedBefore} - ${rupees(-advance)}`);

  return {
    title: nepaliMonthName(worked.bill.month),
    lines,
    total: `${NOTE_WORDS.total} - ${rupees(worked.due)}`,
  };
}

function electricityLine(electricity: WorkedBill['electricity']): string {
  const { reading, previousReading, units, rate, amount, vatPercent, vat } = electricity;
  const withoutVat = `${NOTE_WORDS.electricity} (${reading} - ${previousReading}) - (${units} * ${rate}) = ${rupees(amount)}`;
  return vatPercent
    ? `${withoutVat} + ${vatPercent}%(${rupees(vat)}) = ${rupees(amount + vat)}`
    : withoutVat;
}

function milkLine(milk: WorkedBill['milk']): string {
  const sums = milk.map(({ quantity, rate }) => `(${quantity} * ${rate})`).join(' + ');
  const total = milk.reduce((sum, line) => sum + line.amount, 0);
  return `${NOTE_WORDS.milk} - ${sums} = ${rupees(total)}`;
}

export const noteText = (note: Note): string =>
  [note.title, '', ...note.lines, '', note.total].join('\n');

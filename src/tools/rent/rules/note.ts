import { nepaliMonthName } from '../../../shared/nepaliDates';
import { sum } from '../../../shared/numbers';
import { ELECTRICITY, NOTE_WORDS } from '../model/choices';
import type { ChargeLine, WorkedBill } from './bills';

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
  const { advance } = worked;
  const lines = [
    `${NOTE_WORDS.rent}${half(worked)} - ${rupees(worked.rent)}`,
    ...worked.lines.map((line) => chargeText(line, worked)),
  ];
  if (advance > 0) lines.push(`${NOTE_WORDS.advance} - ${rupees(advance)}`);
  if (advance < 0) lines.push(`${NOTE_WORDS.owedBefore} - ${rupees(-advance)}`);

  return {
    title: nepaliMonthName(worked.bill.month),
    lines,
    total: `${NOTE_WORDS.total} - ${rupees(worked.due)}`,
  };
}

const half = (worked: WorkedBill) => (worked.isHalfMonth ? ` (${NOTE_WORDS.halfMonth})` : '');

function chargeText(line: ChargeLine, worked: WorkedBill): string {
  const { reading, previousReading } = worked.meter;
  const isMonthly = line.type === 'monthly';
  const showsMeter = line.chargeId === ELECTRICITY && line.type === 'unit';
  const name =
    line.noteName +
    (isMonthly ? half(worked) : '') +
    (showsMeter ? ` (${reading} - ${previousReading})` : '');

  const amount = rupees(sum(line.parts.map((part) => part.amount)));
  const sums = line.parts.map(({ count, rate }) => `(${count} * ${rate})`).join(' + ');
  const text = isMonthly ? `${name} - ${amount}` : `${name} - ${sums} = ${amount}`;

  // A percentage of zero, such as VAT once it is removed, is left out.
  const percents = line.percents.filter(({ percent }) => percent > 0);
  if (!percents.length) return text;
  const added = percents.map((one) => ` + ${one.percent}%(${rupees(one.amount)})`).join('');
  return `${text}${added} = ${rupees(line.total)}`;
}

export const noteText = (note: Note): string =>
  [note.title, '', ...note.lines, '', note.total].join('\n');

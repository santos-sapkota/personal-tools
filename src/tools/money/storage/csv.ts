import { ENTRY_TYPE_NAMES } from '../model/choices';
import type { Entry, MoneyData } from '../model/types';
import { effectOf } from '../rules/effects';
import { projectOf } from '../rules/reports';

type Cell = string | number | null | undefined;

/** One line for each entry, for opening in Excel. */
export function toCsv({ accounts, entries }: MoneyData): string {
  const accountName = (id: string) =>
    accounts.find((account) => account.id === id)?.name ?? 'Removed account';

  const columns: [heading: string, value: (entry: Entry) => Cell][] = [
    ['Date', (entry) => entry.date],
    ['Type', (entry) => ENTRY_TYPE_NAMES[entry.type]],
    ['Amount', (entry) => entry.amount],
    ['Currency', (entry) => entry.currency],
    ['Account', (entry) => ('accountId' in entry ? accountName(entry.accountId) : '')],
    ['To account', (entry) => (entry.type === 'transfer' ? accountName(entry.toAccountId) : '')],
    ['Amount received', (entry) => (entry.type === 'transfer' ? entry.amountReceived : '')],
    ['Fee', (entry) => (entry.type === 'transfer' ? entry.fee : '')],
    ['Category', (entry) => ('category' in entry ? entry.category : '')],
    ['Who was it for', (entry) => (entry.type === 'expense' ? entry.forWhom : '')],
    ['Person', people],
    ['Topic', (entry) => ('topic' in entry ? entry.topic : '')],
    ['Direction', direction],
    ['Your share', (entry) => (entry.type === 'sharedBill' ? effectOf(entry).spent : '')],
    ['Trip or project', projectOf],
    ['Note', (entry) => entry.note],
  ];

  const rows: Cell[][] = [
    columns.map(([heading]) => heading),
    ...entries.map((entry) => columns.map(([, value]) => value(entry))),
  ];
  // Excel needs the mark at the start to read names and symbols correctly.
  return '\ufeff' + rows.map((row) => row.map(toCell).join(',')).join('\r\n');
}

function people(entry: Entry): string {
  if ('person' in entry) return entry.person;
  if (entry.type !== 'sharedBill') return '';
  return entry.shares.map((share) => `${share.person} ${share.amount}`).join('; ');
}

function direction(entry: Entry): string {
  if (entry.type === 'repayment') {
    return entry.direction === 'in' ? 'They paid you' : 'You paid them';
  }
  if (entry.type === 'oldBalance') {
    return entry.direction === 'in' ? 'They owe more' : 'You owe more';
  }
  return '';
}

function toCell(value: Cell): string {
  let text = String(value ?? '');
  // Text starting like this would run as a formula in Excel.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

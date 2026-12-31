import { Fragment, useState } from 'react';
import { SelectField } from '../../../shared/components/Fields';
import { Screen } from '../../../shared/components/Screen';
import { formatLongDay, formatMonth, monthOf, today } from '../../../shared/dates';
import { EntryRow } from '../components/EntryRow';
import { ENTRY_TYPE_NAMES } from '../model/choices';
import type { Entry, EntryType } from '../model/types';
import { effectOf } from '../rules/effects';
import { useOpenForm } from '../state/FormsContext';
import { useMoney } from '../state/MoneyContext';
import { useDescribeEntry } from '../state/useDescribeEntry';

const PAGE_SIZE = 40;

/** All entries, newest first. Starts with one account's entries when "accountId" is given. */
export function EntriesScreen({ accountId: firstAccountId = '' }: { accountId?: string }) {
  const { data } = useMoney();
  const openForm = useOpenForm();
  const describe = useDescribeEntry();
  const [search, setSearch] = useState('');
  const [type, setType] = useState<EntryType | ''>('');
  const [accountId, setAccountId] = useState(firstAccountId);
  const [month, setMonth] = useState('');
  const [shownCount, setShownCount] = useState(PAGE_SIZE);

  const months = [...new Set(data.entries.map((entry) => monthOf(entry.date)))];
  const words = search.trim().toLowerCase();

  const usesAccount = (entry: Entry) =>
    ('accountId' in entry && entry.accountId === accountId) ||
    (entry.type === 'transfer' && entry.toAccountId === accountId);
  const matchesSearch = (entry: Entry) => {
    const { title, details, amount } = describe(entry);
    const people = effectOf(entry).people.map(({ person }) => person);
    const kind = ENTRY_TYPE_NAMES[entry.type];
    const text = [title, details, amount, entry.amount, kind, ...people].join(' ');
    return text.toLowerCase().includes(words);
  };
  const matches = data.entries.filter(
    (entry) =>
      (!type || entry.type === type) &&
      (!accountId || usesAccount(entry)) &&
      (!month || monthOf(entry.date) === month) &&
      (!words || matchesSearch(entry)),
  );
  const shown = matches.slice(0, shownCount);
  const remaining = matches.length - shown.length;

  return (
    <Screen
      title="History"
      action={
        <button disabled={!data.accounts.length} onClick={() => openForm({ form: 'entry' })}>
          Add
        </button>
      }
    >
      <input
        type="search"
        placeholder="Search"
        aria-label="Search entries"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <details className="filters" open={firstAccountId !== ''}>
        <summary className="soft">Filter</summary>
        <SelectField
          label="Type"
          options={[['', 'All types'], ...typeOptions]}
          value={type}
          onChange={setType}
        />
        <SelectField
          label="Account"
          options={[
            ['', 'All accounts'],
            ...data.accounts.map(({ id, name }) => [id, name] as const),
          ]}
          value={accountId}
          onChange={setAccountId}
        />
        <SelectField
          label="Month"
          options={[
            ['', 'All time'],
            ...months.map((month) => [month, formatMonth(month)] as const),
          ]}
          value={month}
          onChange={setMonth}
        />
      </details>

      {shown.map((entry, index) => (
        <Fragment key={entry.id}>
          {entry.date !== shown[index - 1]?.date && (
            <p className="day-heading">
              {entry.date === today() ? 'Today' : formatLongDay(entry.date)}
            </p>
          )}
          <EntryRow entry={entry} />
        </Fragment>
      ))}
      {remaining > 0 && (
        <button className="show-more" onClick={() => setShownCount(shownCount + PAGE_SIZE)}>
          Show {Math.min(PAGE_SIZE, remaining)} more
        </button>
      )}
      {shown.length === 0 && (
        <p className="soft day-heading">
          {data.entries.length
            ? 'Nothing matches.'
            : 'Your entries will appear here, newest first. Tap one to edit, copy or delete it.'}
        </p>
      )}
    </Screen>
  );
}

const typeOptions = Object.entries(ENTRY_TYPE_NAMES) as [EntryType, string][];

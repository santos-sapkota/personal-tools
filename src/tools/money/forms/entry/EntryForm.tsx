import { useState } from 'react';
import { Segments } from '../../../../shared/components/Choosers';
import {
  AmountField,
  DateField,
  SelectField,
  TextField,
} from '../../../../shared/components/Fields';
import { FormDialog, messageFor } from '../../../../shared/components/FormDialog';
import { useToast } from '../../../../shared/components/Toast';
import { today } from '../../../../shared/dates';
import type { Entry, EntryType } from '../../model/types';
import { projectOf } from '../../rules/reports';
import { useMoney } from '../../state/MoneyContext';
import { entryChange, entryKey } from '../../storage/items';
import {
  buildEntry,
  categoryChoices,
  categoryOf,
  currencyOf,
  draftFrom,
  newDraft,
  projectsIn,
  rememberAccount,
  usesNoAccount,
  type EntryDraft,
} from './draft';
import {
  AccountFields,
  BillSharingFields,
  DebtFields,
  PersonFields,
  TransferFields,
  WhoFields,
} from './EntryFields';

/** The four choices at the top of the form. "People" covers everything between me and others. */
const TABS: [EntryType, string][] = [
  ['expense', 'Expense'],
  ['income', 'Income'],
  ['transfer', 'Transfer'],
  ['lent', 'People'],
];

const PEOPLE_TYPES: [EntryType, string][] = [
  ['lent', 'I lent money, it will come back'],
  ['given', 'I gave money, it won’t come back'],
  ['borrowed', 'I borrowed money'],
  ['repayment', 'A debt was paid back'],
  ['held', 'I’m holding money for someone'],
  ['sharedBill', 'We split a bill'],
  ['oldBalance', 'Old balance from before'],
];

interface Props {
  start?: Partial<EntryDraft>;
  onClose: () => void;
}

export function EntryForm({ start = {}, onClose }: Props) {
  const { data, saved, save } = useMoney();
  const showToast = useToast();
  const [draft, setDraft] = useState<EntryDraft>(() =>
    start.original ? draftFrom(data, start.original) : newDraft(data, start),
  );
  const change = (changes: Partial<EntryDraft>) => setDraft({ ...draft, ...changes });

  const { original, type } = draft;
  const isAboutPeople = PEOPLE_TYPES.some(([peopleType]) => peopleType === type);
  const hasCategory = ['expense', 'income', 'sharedBill'].includes(type);
  const hasProject = ['expense', 'sharedBill', 'given'].includes(type);
  const fields = { draft, change };

  async function submit() {
    const entry = buildEntry(data, draft);
    await save([entryChange(entry)], { startedAt: saved.device.startedAt ?? Date.now() });
    if ('accountId' in entry) rememberAccount(entry.accountId);
    onClose();
    showToast({ message: original ? 'Changes saved' : 'Added' });
  }

  function copy() {
    change({ original: null, date: '' });
    showToast({ message: 'Copied. Change what you need, then add it.' });
  }

  async function remove(entry: Entry) {
    try {
      await save([{ key: entryKey(entry.id), value: null }]);
      onClose();
      showToast({
        message: 'Entry deleted',
        action: { label: 'Undo', run: () => void save([entryChange(entry)]) },
      });
    } catch (problem) {
      showToast({ message: messageFor(problem) });
    }
  }

  return (
    <FormDialog
      title={original ? 'Edit entry' : 'Add entry'}
      submitLabel={original ? 'Save changes' : 'Add entry'}
      onSubmit={submit}
      onClose={onClose}
      otherButtons={
        original && (
          <>
            <button type="button" onClick={copy}>
              Copy
            </button>
            <button type="button" onClick={() => remove(original)}>
              Delete
            </button>
          </>
        )
      }
    >
      <Segments
        label="Type of entry"
        options={TABS}
        value={isAboutPeople ? 'lent' : type}
        onChange={(newType) => change({ type: newType })}
      />
      {isAboutPeople && (
        <SelectField
          label="What happened?"
          options={PEOPLE_TYPES}
          value={type}
          onChange={(newType) => change({ type: newType })}
        />
      )}
      <DebtFields {...fields} />

      <AmountField
        isMain
        label={`${type === 'sharedBill' ? 'Whole bill' : 'Amount'} (${currencyOf(data, draft)})`}
        value={draft.amount}
        // A new total splits a bill equally again.
        onChange={(amount) => change({ amount, customShares: {} })}
        placeholder="0"
      />

      <PersonFields {...fields} />
      {type === 'transfer' && <TransferFields {...fields} />}
      {type !== 'transfer' && !usesNoAccount(draft) && <AccountFields {...fields} />}
      {type === 'sharedBill' && <BillSharingFields {...fields} />}

      {hasCategory && (
        <SelectField
          label="Category"
          options={categoryChoices(draft)}
          value={categoryOf(draft)}
          onChange={(category) => change({ category })}
        />
      )}
      {type === 'expense' && <WhoFields {...fields} />}
      {hasProject && (
        <details open={original !== null && projectOf(original) !== undefined}>
          <summary className="soft">Part of a trip or project?</summary>
          <TextField
            label="Trip or project"
            value={draft.project}
            onChange={(project) => change({ project })}
            suggestions={projectsIn(data)}
            maxLength={40}
            placeholder="Such as Pokhara trip"
          />
        </details>
      )}

      <DateField label="Date" value={draft.date || today()} onChange={(date) => change({ date })} />
      <TextField
        label="Note"
        value={draft.note}
        onChange={(note) => change({ note })}
        placeholder="Optional"
      />
    </FormDialog>
  );
}

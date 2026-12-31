import { useState } from 'react';
import { Chips } from '../../../../shared/components/Choosers';
import { AmountField, DateField, TextField } from '../../../../shared/components/Fields';
import { FormDialog, messageFor } from '../../../../shared/components/FormDialog';
import { useToast } from '../../../../shared/components/Toast';
import { formatDay, today } from '../../../../shared/dates';
import { GENERAL_TOPIC, ME } from '../../model/choices';
import { happeningOf } from '../../model/happenings';
import type { Entry } from '../../model/types';
import { useMoney } from '../../state/MoneyContext';
import { entryChange, entryKey } from '../../storage/items';
import {
  buildEntry,
  categoriesByUse,
  categoryOf,
  currencyOf,
  draftFrom,
  newDraft,
  projectsIn,
  rememberAccount,
  SOMEONE_ELSE,
  usesNoAccount,
  type EntryDraft,
} from './draft';
import {
  AccountFields,
  BillSharingFields,
  DebtFields,
  PersonFields,
  TopicField,
  TransferFields,
  WhoFields,
} from './EntryFields';
import { WhatHappened } from './WhatHappened';

interface Props {
  start?: Partial<EntryDraft>;
  onClose: () => void;
}

const CATEGORIES_AT_FIRST = 7;

export function EntryForm({ start = {}, onClose }: Props) {
  const { data, saved, save } = useMoney();
  const showToast = useToast();
  const [draft, setDraft] = useState<EntryDraft>(() =>
    start.original ? draftFrom(data, start.original) : newDraft(data, start),
  );
  const change = (changes: Partial<EntryDraft>) => setDraft({ ...draft, ...changes });

  const [isChoosing, setIsChoosing] = useState(!start.original && !start.type);

  const { original, type } = draft;
  const hasCategory = ['expense', 'income', 'sharedBill'].includes(type);
  const hasProject = ['expense', 'sharedBill', 'given'].includes(type);
  const hasTopicInDetails = ['sharedBill', 'lent', 'borrowed', 'held', 'oldBalance'].includes(type);
  const categories = categoriesByUse(data, draft);
  const fields = { draft, change };

  if (isChoosing) {
    return (
      <WhatHappened
        onChoose={(newType) => {
          change({ type: newType });
          setIsChoosing(false);
        }}
        onClose={onClose}
      />
    );
  }

  async function submit() {
    const entry = buildEntry(data, draft);
    await save([entryChange(entry)], { startedAt: saved.device.startedAt ?? Date.now() });
    if ('accountId' in entry) rememberAccount(entry.accountId);
    onClose();
    showToast({ message: 'Saved' });
  }

  function copy() {
    change({ original: null, date: '' });
    showToast({ message: 'This is a copy. Change what you need, then save.' });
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
      title={happeningOf(type).title}
      titleButton={
        <button type="button" className="link" onClick={() => setIsChoosing(true)}>
          Change
        </button>
      }
      submitLabel="Save"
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
      {hasCategory && (
        <Chips
          label="Category"
          options={categories}
          value={categoryOf(draft)}
          onChange={(category) => change({ category })}
          shownAtFirst={CATEGORIES_AT_FIRST}
        />
      )}
      {type === 'transfer' && <TransferFields {...fields} />}
      {type !== 'transfer' && !usesNoAccount(draft) && <AccountFields {...fields} />}
      {type === 'sharedBill' && <BillSharingFields {...fields} />}
      <TextField
        label="Note"
        value={draft.note}
        onChange={(note) => change({ note })}
        placeholder="Optional"
      />

      <details className="more-details">
        <summary>
          <span>Details</span>
          <span className="soft">{detailsText(draft)}</span>
        </summary>
        <div>
          {type === 'expense' && <WhoFields {...fields} />}
          {hasTopicInDetails && <TopicField {...fields} />}
          <DateField
            label="Date"
            value={draft.date || today()}
            onChange={(date) => change({ date })}
          />
          {hasProject && (
            <TextField
              label="Trip or project"
              value={draft.project}
              onChange={(project) => change({ project })}
              suggestions={projectsIn(data)}
              maxLength={40}
              placeholder="Optional"
            />
          )}
        </div>
      </details>
    </FormDialog>
  );
}

/** What the closed details hold, such as "For me, today". */
function detailsText({ type, forWhom, forWhomName, date, project, topic }: EntryDraft): string {
  const who = forWhom === SOMEONE_ELSE ? forWhomName || 'Someone else' : forWhom;
  const day = !date || date === today() ? 'today' : formatDay(date);
  const matter = topic === GENERAL_TOPIC ? '' : topic;
  return [type === 'expense' && `For ${who === ME ? 'me' : who}`, matter, project, day]
    .filter(Boolean)
    .join(', ');
}

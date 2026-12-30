import { useState } from 'react';
import { AmountField, SideBySide, TextField } from '../../../shared/components/Fields';
import { FormDialog, FormError } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { ME, TOGETHER } from '../model/choices';
import type { MoneyData } from '../model/types';
import { findName, knownPeople, renamePerson, tidyName } from '../rules/people';
import { useMoney } from '../state/MoneyContext';
import { entryChange, settingChanges } from '../storage/items';
import { amountText, optionalAmount } from './readAmount';

interface Row {
  /** The name before editing, or empty for a new person. */
  savedName: string;
  name: string;
  providedBefore: string;
}

const emptyRow = (): Row => ({ savedName: '', name: '', providedBefore: '' });

export function FamilyForm({ onClose }: { onClose: () => void }) {
  const { data, save } = useMoney();
  const { settings } = data;
  const showToast = useToast();
  const [rows, setRows] = useState<Row[]>(
    settings.family.length
      ? settings.family.map((name) => ({
          savedName: name,
          name,
          providedBefore: amountText(settings.providedBefore[name]),
        }))
      : [emptyRow(), emptyRow()],
  );
  const [together, setTogether] = useState(settings.together ?? '');

  const updateRow = (index: number, change: Partial<Row>) =>
    setRows(rows.map((row, i) => (i === index ? { ...row, ...change } : row)));

  async function submit() {
    const { family, providedBefore } = readRows(rows);
    const partner = rows.find((row) => row.savedName && row.savedName === together.trim());
    const partnerName = tidyName(partner?.name || together);
    await save([
      ...renamedEntries(data, rows).map(entryChange),
      ...settingChanges({
        family,
        providedBefore,
        together: findName(family, partnerName) ?? (partnerName || null),
      }),
    ]);
    onClose();
    showToast({ message: 'Family saved' });
  }

  return (
    <FormDialog title="Family" submitLabel="Save family" onSubmit={submit} onClose={onClose}>
      <p className="soft">
        People you provide for. Each one gets their own report. The amount is what you had already
        provided before using this app, if you know it.
      </p>
      {rows.map((row, index) => (
        <SideBySide key={index}>
          <TextField
            label="Name"
            value={row.name}
            onChange={(name) => updateRow(index, { name })}
            maxLength={60}
          />
          <AmountField
            label="Before this app"
            value={row.providedBefore}
            onChange={(providedBefore) => updateRow(index, { providedBefore })}
            placeholder="0"
          />
        </SideBySide>
      ))}
      <div>
        <button type="button" onClick={() => setRows([...rows, emptyRow()])}>
          Add another
        </button>
      </div>
      <TextField
        label="“Together” means you and"
        value={together}
        onChange={setTogether}
        suggestions={knownPeople(data)}
        maxLength={60}
        placeholder="Your partner’s name"
      />
      <p className="small soft">Empty a name to take someone off the list. Their entries stay.</p>
    </FormDialog>
  );
}

function readRows(rows: Row[]) {
  const family: string[] = [];
  const providedBefore: Record<string, number> = {};
  for (const row of rows) {
    const name = tidyName(row.name);
    if (!name) continue;
    if (findName([ME, TOGETHER], name)) {
      throw new FormError(`“${name}” is already a choice of its own.`);
    }
    if (findName(family, name)) throw new FormError(`${name} is on the list twice.`);
    family.push(name);
    const amount = optionalAmount(row.providedBefore, `Check the amount for ${name}.`);
    if (amount) providedBefore[name] = amount;
  }
  return { family, providedBefore };
}

/** Renaming someone here also renames them in every entry. */
function renamedEntries(data: MoneyData, rows: Row[]) {
  const changed = new Map<string, MoneyData['entries'][number]>();
  let current = data;
  for (const row of rows) {
    const name = tidyName(row.name);
    if (!row.savedName || !name || row.savedName === name) continue;
    for (const entry of renamePerson(current, row.savedName, name).entries) {
      changed.set(entry.id, entry);
    }
    current = {
      ...data,
      entries: data.entries.map((entry) => changed.get(entry.id) ?? entry),
    };
  }
  return [...changed.values()];
}

import { useState } from 'react';
import { TextField } from '../../../shared/components/Fields';
import { FormDialog, FormError } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { findName, knownPeople, renamePerson, tidyName } from '../rules/people';
import { useMoney } from '../state/MoneyContext';
import { personAddress } from '../addresses';
import { entryChange, settingChanges } from '../storage/items';

export function RenameForm({ person, onClose }: { person: string; onClose: () => void }) {
  const { data, save } = useMoney();
  const showToast = useToast();
  const [name, setName] = useState(person);

  async function submit() {
    const typed = tidyName(name);
    if (!typed) throw new FormError('Enter a name.');
    // Joining someone who already exists keeps their spelling.
    const others = knownPeople(data).filter((other) => other !== person);
    const newName = findName(others, typed) ?? typed;

    if (newName !== person) {
      const { entries, settings } = renamePerson(data, person, newName);
      const { family, together, providedBefore } = settings;
      await save([
        ...entries.map(entryChange),
        ...settingChanges({ family, together, providedBefore }),
      ]);
      location.replace(personAddress(newName));
      showToast({ message: 'Name changed' });
    }
    onClose();
  }

  return (
    <FormDialog
      title={`Rename ${person}`}
      submitLabel="Save name"
      onSubmit={submit}
      onClose={onClose}
    >
      <TextField
        label="New name"
        value={name}
        onChange={setName}
        maxLength={60}
        hint="If this name already exists, the two are joined into one person."
      />
    </FormDialog>
  );
}

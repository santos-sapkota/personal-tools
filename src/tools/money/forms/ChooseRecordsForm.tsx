import { useState } from 'react';
import { FormDialog, FormError } from '../../../shared/components/FormDialog';
import { formatDay, toDay } from '../../../shared/dates';
import { useSync } from '../state/SyncContext';
import type { Contents, Keep } from '../storage/sync';

interface Props {
  device: Contents;
  drive: Contents;
  onClose: () => void;
}

/** Asks which records to keep when this device and Drive hold two separate sets. */
export function ChooseRecordsForm({ device, drive, onClose }: Props) {
  const { sync } = useSync();
  const [keep, setKeep] = useState<Keep | null>(null);

  async function submit() {
    if (!keep) throw new FormError('Choose which records to keep.');
    onClose();
    await sync(keep);
  }

  return (
    <FormDialog
      title="Which records do you want?"
      submitLabel="Keep these"
      onSubmit={submit}
      onClose={onClose}
    >
      <p>
        This device and your Google Drive have different sets of records. The one you don’t choose
        is replaced.
      </p>
      <Choice
        name="This device"
        contents={device}
        isChosen={keep === 'device'}
        onChoose={() => setKeep('device')}
      />
      <Choice
        name="Google Drive"
        contents={drive}
        isChosen={keep === 'drive'}
        onChoose={() => setKeep('drive')}
      />
    </FormDialog>
  );
}

interface ChoiceProps {
  name: string;
  contents: Contents;
  isChosen: boolean;
  onChoose: () => void;
}

const Choice = ({ name, contents, isChosen, onChoose }: ChoiceProps) => (
  <label className="choice">
    <input type="radio" name="records" checked={isChosen} onChange={onChoose} />
    <span>
      <b>{name}</b>
      <small>
        {contents.accounts} accounts and {contents.entries} entries,{' '}
        {contents.isExample
          ? 'example data'
          : `last changed ${formatDay(toDay(new Date(contents.changedAt)))}`}
      </small>
    </span>
  </label>
);

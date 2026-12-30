import { ButtonRow } from '../../../shared/components/Rows';
import { Screen } from '../../../shared/components/Screen';
import { formatDay, toDay } from '../../../shared/dates';
import { countChangesSince } from '../../../shared/sync/merge';
import { canSync, describeSync, useSync } from '../../../shared/sync/SyncContext';
import { EraseForm } from '../forms/EraseForm';
import { useOpenForm } from '../state/FormsContext';
import { useRent } from '../state/RentContext';
import { useChooseBackup, useSaveBackup } from '../state/useBackups';

export function SettingsScreen() {
  const { saved } = useRent();
  const { isExample, lastBackupAt } = saved.device;
  const openForm = useOpenForm();
  const saveBackup = useSaveBackup();
  const chooseBackup = useChooseBackup();
  const unsaved = countChangesSince(saved, lastBackupAt);
  const sync = useSync();

  return (
    <Screen title="Settings">
      {canSync && (
        <ButtonRow
          title="Sync with Google Drive"
          note={describeSync(sync)}
          onClick={() => void sync.sync()}
        />
      )}
      <ButtonRow
        title="Save a backup"
        note={
          lastBackupAt
            ? `Last saved ${formatDay(toDay(new Date(lastBackupAt)))}${unsaved ? ', with changes since' : ''}`
            : 'Not saved yet. Keep the file somewhere safe, such as your Drive.'
        }
        onClick={saveBackup}
      />
      <ButtonRow
        title="Open a backup"
        note="Replaces the rent records on this device"
        onClick={chooseBackup}
      />
      <ButtonRow
        title={isExample ? 'Clear the example data' : 'Erase everything'}
        note={
          isExample ? 'Start with your own floors' : 'Removes the rent records from this device'
        }
        onClick={() => openForm((onClose) => <EraseForm onClose={onClose} />)}
      />
      <p className="soft small settings-note">
        {canSync
          ? 'Your records are kept on this device. Syncing also keeps a copy in your own Google Drive, and they are sent nowhere else.'
          : 'Your records are kept only on this device and never sent anywhere.'}
      </p>
    </Screen>
  );
}

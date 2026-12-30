import { ButtonRow } from '../../../shared/components/Rows';
import { Screen } from '../../../shared/components/Screen';
import { formatDay, toDay } from '../../../shared/dates';
import { EraseForm } from '../forms/EraseForm';
import { useOpenForm } from '../state/FormsContext';
import { useRent } from '../state/RentContext';
import { countUnsaved, useChooseBackup, useSaveBackup } from '../state/useBackups';

export function SettingsScreen() {
  const { saved } = useRent();
  const { isExample, lastBackupAt } = saved.device;
  const openForm = useOpenForm();
  const saveBackup = useSaveBackup();
  const chooseBackup = useChooseBackup();
  const unsaved = countUnsaved(saved);

  return (
    <Screen title="Settings">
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
        Rent records are kept only on this device and never sent anywhere. They don’t sync with
        Google Drive yet, so use one device, or move them with a backup.
      </p>
    </Screen>
  );
}

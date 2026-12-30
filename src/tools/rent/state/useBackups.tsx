import { messageFor } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { today } from '../../../shared/dates';
import { giveFile } from '../../../shared/files';
import { OpenBackupForm } from '../forms/OpenBackupForm';
import { readBackup, writeBackup } from '../storage/backup';
import type { RentSaved } from '../storage/items';
import { useOpenForm } from './FormsContext';
import { useRent } from './RentContext';

/** Gives a function that saves a backup file and remembers when. */
export function useSaveBackup() {
  const { saved, save } = useRent();
  const showToast = useToast();

  return async () => {
    const items = [...saved.items.values()];
    const lastBackupAt = Math.max(Date.now(), ...items.map((item) => item.changedAt));
    try {
      const name = `rent-manager-${today()}.json`;
      if (!(await giveFile(name, writeBackup(items), 'application/json'))) return;
      await save([], { lastBackupAt });
      showToast({ message: 'Backup saved. Keep a copy off this device.' });
    } catch (problem) {
      showToast({ message: messageFor(problem) });
    }
  };
}

/** Gives a function that asks for a backup file, checks it, and offers to open it. */
export function useChooseBackup() {
  const openForm = useOpenForm();
  const showToast = useToast();

  return () => {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.onchange = async () => {
      const file = picker.files?.[0];
      if (!file) return;
      try {
        const backup = readBackup(await file.text());
        openForm((onClose) => <OpenBackupForm backup={backup} onClose={onClose} />);
      } catch (problem) {
        showToast({ message: (problem as Error).message });
      }
    };
    picker.click();
  };
}

/** How many changes are not in a backup yet. */
export const countUnsaved = ({ items, device }: RentSaved): number =>
  [...items.values()].filter((item) => item.changedAt > (device.lastBackupAt ?? 0)).length;

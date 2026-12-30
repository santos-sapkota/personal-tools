import { useToast } from '../../../shared/components/Toast';
import { readBackup } from '../storage/backup';
import { useOpenForm } from './FormsContext';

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
        openForm({ form: 'openBackup', backup: readBackup(await file.text()) });
      } catch (problem) {
        showToast({ message: (problem as Error).message });
      }
    };
    picker.click();
  };
}

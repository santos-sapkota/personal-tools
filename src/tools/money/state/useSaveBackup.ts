import { messageFor } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { today } from '../../../shared/dates';
import { giveFile } from '../../../shared/files';
import { writeBackup } from '../storage/backup';
import type { Saved } from '../storage/database';
import { useMoney } from './MoneyContext';

/** Gives a function that saves a backup file and remembers when. */
export function useSaveBackup() {
  const { saved, save } = useMoney();
  const showToast = useToast();

  return async () => {
    const items = [...saved.items.values()];
    const lastBackupAt = Math.max(Date.now(), ...items.map((item) => item.changedAt));
    try {
      const name = `money-manager-${today()}.json`;
      if (!(await giveFile(name, writeBackup(items), 'application/json'))) return;
      await save([], { lastBackupAt });
      showToast({ message: 'Backup saved. Keep a copy off this device.' });
    } catch (problem) {
      showToast({ message: messageFor(problem) });
    }
  };
}

/** How many changes are not in a backup yet. */
export function countUnsaved({ items, device }: Saved): number {
  const lastBackupAt = device.lastBackupAt ?? 0;
  return [...items.values()].filter((item) => item.changedAt > lastBackupAt).length;
}

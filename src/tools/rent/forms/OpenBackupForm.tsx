import { FormDialog } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { formatDay, toDay } from '../../../shared/dates';
import { ADDRESS } from '../addresses';
import { useRent } from '../state/RentContext';
import type { Backup } from '../storage/backup';
import { toRentData } from '../storage/items';

export function OpenBackupForm({ backup, onClose }: { backup: Backup; onClose: () => void }) {
  const { data, saved, replaceEverything } = useRent();
  const showToast = useToast();
  const contents = toRentData(backup.items.values());

  async function submit() {
    const newest = Math.max(...[...backup.items.values()].map((item) => item.changedAt));
    const now = Date.now();
    const undo = await replaceEverything({
      items: backup.items,
      device: {
        startedAt: now,
        lastBackupAt: Math.max(now, newest),
        syncEmail: saved.device.syncEmail,
      },
    });
    onClose();
    location.hash = ADDRESS.month;
    showToast({ message: 'Backup opened', action: { label: 'Undo', run: () => void undo() } });
    void navigator.storage?.persist?.();
  }

  return (
    <FormDialog
      title="Open this backup?"
      submitLabel="Open backup"
      onSubmit={submit}
      onClose={onClose}
    >
      <p>
        It has {contents.floors.length} floors and {contents.bills.length} bills
        {backup.savedAt && `, saved on ${formatDay(toDay(backup.savedAt))}`}.
      </p>
      {data.floors.length > 0 && (
        <p>
          It will replace the {data.floors.length} floors and {data.bills.length} bills here now.
        </p>
      )}
    </FormDialog>
  );
}

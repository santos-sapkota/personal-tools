import { FormDialog } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { formatDay, toDay } from '../../../shared/dates';
import { ADDRESS } from '../addresses';
import { useMoney } from '../state/MoneyContext';
import type { Backup } from '../storage/backup';
import { toMoneyData } from '../storage/items';

export function OpenBackupForm({ backup, onClose }: { backup: Backup; onClose: () => void }) {
  const { data, saved, replaceEverything } = useMoney();
  const showToast = useToast();
  const contents = toMoneyData(backup.items.values(), '');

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
    location.hash = ADDRESS.home;
    showToast({
      message: 'Backup opened',
      action: { label: 'Undo', run: () => void undo() },
    });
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
        It has {contents.accounts.length} accounts and {contents.entries.length} entries
        {backup.savedAt && `, saved on ${formatDay(toDay(backup.savedAt))}`}.
      </p>
      {data.accounts.length > 0 && (
        <p>
          It will replace the {data.accounts.length} accounts and {data.entries.length} entries on
          this device now.
        </p>
      )}
    </FormDialog>
  );
}

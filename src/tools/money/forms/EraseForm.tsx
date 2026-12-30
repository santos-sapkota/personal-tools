import { FormDialog } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { ADDRESS } from '../addresses';
import { useMoney } from '../state/MoneyContext';
import { useSaveBackup } from '../state/useSaveBackup';

export function EraseForm({ onClose }: { onClose: () => void }) {
  const { data, saved, replaceEverything } = useMoney();
  const showToast = useToast();
  const saveBackup = useSaveBackup();
  const { isExample } = saved.device;

  async function submit() {
    const undo = await replaceEverything({ items: new Map(), device: {} });
    onClose();
    location.hash = ADDRESS.home;
    showToast(
      isExample
        ? { message: 'Ready for your own accounts' }
        : { message: 'Everything erased', action: { label: 'Undo', run: () => void undo() } },
    );
  }

  if (isExample) {
    return (
      <FormDialog
        title="Clear the example data?"
        submitLabel="Clear it"
        onSubmit={submit}
        onClose={onClose}
      >
        <p>The app will be empty and ready for your own accounts.</p>
      </FormDialog>
    );
  }
  return (
    <FormDialog
      title="Erase everything?"
      submitLabel="Erase everything"
      onSubmit={submit}
      onClose={onClose}
      otherButtons={
        <button type="button" onClick={saveBackup}>
          Save a backup first
        </button>
      }
    >
      <p>
        This removes {data.accounts.length} accounts and {data.entries.length} entries from this
        device.{' '}
        {saved.device.lastSyncedAt
          ? 'The copy in your Google Drive stays, and syncing brings it back.'
          : 'Without a backup, they can’t be brought back later.'}
      </p>
    </FormDialog>
  );
}

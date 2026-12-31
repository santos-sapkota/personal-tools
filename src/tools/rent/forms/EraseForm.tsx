import { FormDialog } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { ADDRESS } from '../addresses';
import { useRent } from '../state/RentContext';

export function EraseForm({ onClose }: { onClose: () => void }) {
  const { data, saved, replaceEverything } = useRent();
  const showToast = useToast();
  const { isExample } = saved.device;

  async function submit() {
    const undo = await replaceEverything({ items: new Map(), device: {} });
    onClose();
    location.hash = ADDRESS.month;
    showToast(
      isExample
        ? { message: 'Ready for your own floors' }
        : { message: 'Everything erased', action: { label: 'Undo', run: () => void undo() } },
    );
  }

  return (
    <FormDialog
      title={isExample ? 'Clear the example data?' : 'Erase everything?'}
      submitLabel={isExample ? 'Clear it' : 'Erase everything'}
      onSubmit={submit}
      onClose={onClose}
    >
      <p>
        {isExample
          ? 'The rent manager will be empty and ready for your own floors.'
          : `This removes ${data.floors.length} floors and ${data.bills.length} bills from this device. ${
              saved.device.lastSyncedAt
                ? 'The copy in your Google Drive stays, and syncing brings it back.'
                : 'Without a backup, they can’t be brought back later.'
            } Money manager isn’t touched.`}
      </p>
    </FormDialog>
  );
}

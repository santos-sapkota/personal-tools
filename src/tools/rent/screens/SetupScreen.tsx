import { canSync, useSync } from '../../../shared/sync/SyncContext';
import { MoveInForm } from '../forms/MoveInForm';
import { useOpenForm } from '../state/FormsContext';
import { useRent } from '../state/RentContext';
import { useChooseBackup } from '../state/useBackups';
import { exampleItems } from '../storage/exampleData';

/** What every tab shows until there is a floor. */
export function SetupScreen() {
  const { replaceEverything } = useRent();
  const openForm = useOpenForm();
  const chooseBackup = useChooseBackup();
  const { sync, isSyncing } = useSync();
  const showExample = () =>
    replaceEverything({
      items: exampleItems(),
      device: { isExample: true, startedAt: Date.now() },
    });

  return (
    <main className="screen">
      <h1>Let’s set up your floors</h1>
      <p className="soft setup-intro">
        Add each floor you rent out. Everything you enter stays on this device
        {canSync && ', unless you sync it with your own Google Drive'}.
      </p>
      <button
        className="primary wide"
        onClick={() => openForm((onClose) => <MoveInForm onClose={onClose} />)}
      >
        Add a floor
      </button>
      <p className="soft setup-other">Already have records, or just looking?</p>
      <div className="buttons">
        {canSync && (
          <button disabled={isSyncing} onClick={() => void sync()}>
            {isSyncing ? 'Syncing…' : 'Get them from Google Drive'}
          </button>
        )}
        <button onClick={chooseBackup}>Open a backup</button>
        <button onClick={showExample}>Try it with example data</button>
      </div>
    </main>
  );
}

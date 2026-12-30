import { countChangesSince } from '../../../shared/sync/merge';
import { canSync, useSync } from '../../../shared/sync/SyncContext';
import { Notice } from '../components/Notice';
import { EraseForm } from '../forms/EraseForm';
import { ADDRESS } from '../addresses';
import { useOpenForm } from '../state/FormsContext';
import { useRent } from '../state/RentContext';
import { useSaveBackup } from '../state/useBackups';
import { database } from '../storage/database';

const ONE_WEEK = 7 * 24 * 60 * 60 * 1000;

/** Things to know or do, shown above the bills. */
export function RentNotices() {
  const { data, saved } = useRent();
  const openForm = useOpenForm();
  const saveBackup = useSaveBackup();
  const { sync, isSyncing } = useSync();
  const { isExample, lastBackupAt, lastSyncedAt, startedAt } = saved.device;
  const usesSync = canSync && lastSyncedAt !== undefined;
  const lastCopyAt = Math.max(lastBackupAt ?? 0, lastSyncedAt ?? 0);
  const lastSafe = lastCopyAt || (startedAt ?? Date.now());
  const needsBackup = countChangesSince(saved, lastCopyAt) > 0 && Date.now() - lastSafe > ONE_WEEK;

  return (
    <>
      {isExample && (
        <Notice text="This is example data with made-up names.">
          <button onClick={() => openForm((onClose) => <EraseForm onClose={onClose} />)}>
            Clear it and start
          </button>
        </Notice>
      )}
      {!database.canSave() && (
        <Notice text="This browser won’t let the app save. Anything you enter will be lost when you close it. Open it in a normal window, not a private one." />
      )}
      {!data.rates.some((rate) => rate.kind === 'electricity') && (
        <Notice text="Set your rates for electricity, milk and the rest, so bills can be worked out.">
          <a href={ADDRESS.rates}>Set rates</a>
        </Notice>
      )}
      {needsBackup && !isExample && (
        <Notice text={`Your latest changes are not ${usesSync ? 'synced' : 'in a backup'} yet.`}>
          {usesSync ? (
            <button disabled={isSyncing} onClick={() => void sync()}>
              Sync now
            </button>
          ) : (
            <button onClick={saveBackup}>Save a backup</button>
          )}
        </Notice>
      )}
    </>
  );
}

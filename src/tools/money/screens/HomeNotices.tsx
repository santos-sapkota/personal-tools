import type { ReactNode } from 'react';
import { useOpenForm } from '../state/FormsContext';
import { useMoney } from '../state/MoneyContext';
import { canSync, useSync } from '../../../shared/sync/SyncContext';
import { countChangesSince } from '../../../shared/sync/merge';
import { useSaveBackup } from '../state/useSaveBackup';
import { canSave } from '../storage/database';

const ONE_WEEK = 7 * 24 * 60 * 60 * 1000;

/** Things to know or do, shown above the totals. */
export function HomeNotices() {
  const { summary, saved } = useMoney();
  const { device } = saved;
  const openForm = useOpenForm();
  const saveBackup = useSaveBackup();

  const { sync, isSyncing } = useSync();
  const usesSync = canSync && device.lastSyncedAt !== undefined;

  const lastCopyAt = Math.max(device.lastBackupAt ?? 0, device.lastSyncedAt ?? 0);
  const unsaved = countChangesSince(saved, lastCopyAt);
  const lastSafe = lastCopyAt || (device.startedAt ?? Date.now());
  const needsBackup = unsaved > 0 && Date.now() - lastSafe > ONE_WEEK;

  return (
    <>
      {device.isExample && (
        <Notice text="This is example data with made-up names.">
          <button onClick={() => openForm({ form: 'erase' })}>Clear it and start</button>
        </Notice>
      )}
      {!canSave() && (
        <Notice text="This browser won’t let the app save. Anything you enter will be lost when you close it. Open it in a normal window, not a private one." />
      )}
      {needsBackup && !device.isExample && (
        <Notice
          text={`${unsaved} ${unsaved === 1 ? 'change' : 'changes'} ${usesSync ? 'not synced' : 'not in a backup'} yet.`}
        >
          {usesSync ? (
            <button disabled={isSyncing} onClick={() => void sync()}>
              Sync now
            </button>
          ) : (
            <button onClick={saveBackup}>Save a backup</button>
          )}
        </Notice>
      )}
      {summary.needsDollarRate && (
        <Notice text="Set a dollar rate so your $ amounts are counted.">
          <button onClick={() => openForm({ form: 'dollarRate' })}>Set rate</button>
        </Notice>
      )}
    </>
  );
}

const Notice = ({ text, children }: { text: string; children?: ReactNode }) => (
  <div className="notice">
    <p>{text}</p>
    {children}
  </div>
);

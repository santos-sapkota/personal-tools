import { ButtonRow } from '../../../shared/components/Rows';
import { Screen } from '../../../shared/components/Screen';
import { formatDay, toDay, today } from '../../../shared/dates';
import { giveFile } from '../../../shared/files';
import { useOpenForm } from '../state/FormsContext';
import { useMoney } from '../state/MoneyContext';
import { useChooseBackup } from '../state/useChooseBackup';
import { canSync, useSync } from '../state/SyncContext';
import { countChangesSince, useSaveBackup } from '../state/useSaveBackup';
import type { Saved } from '../storage/database';
import { toCsv } from '../storage/csv';

export function SettingsScreen() {
  const { data, saved, money } = useMoney();
  const { family, dollarRate, budgets, mainCurrency } = data.settings;
  const { isExample } = saved.device;
  const openForm = useOpenForm();
  const saveBackup = useSaveBackup();
  const chooseBackup = useChooseBackup();
  const { sync } = useSync();
  const syncStatus = useSyncStatus();
  const backupStatus = useBackupStatus();
  const exportCsv = () => giveFile(`money-entries-${today()}.csv`, toCsv(data), 'text/csv');

  return (
    <Screen title="Settings">
      <ButtonRow
        title="Family"
        note={family.join(', ') || 'Add the people you provide for'}
        onClick={() => openForm({ form: 'family' })}
      />
      {mainCurrency !== 'USD' && (
        <ButtonRow
          title="Dollar rate"
          note={dollarRate ? `$1 is ${money(dollarRate)}` : 'Not set'}
          onClick={() => openForm({ form: 'dollarRate' })}
        />
      )}
      <ButtonRow
        title="Monthly budgets"
        note={budgets.length ? `${budgets.length} set` : 'None set'}
        onClick={() => openForm({ form: 'budgets' })}
      />

      <h2 className="section-title">Your records</h2>
      {canSync && (
        <ButtonRow title="Sync with Google Drive" note={syncStatus} onClick={() => void sync()} />
      )}
      <ButtonRow title="Save a backup" note={backupStatus} onClick={saveBackup} />
      <ButtonRow
        title="Open a backup"
        note="Replaces everything on this device"
        onClick={chooseBackup}
      />
      <ButtonRow
        title="Export entries for Excel"
        note="One line for each entry"
        onClick={exportCsv}
      />
      <ButtonRow
        title={isExample ? 'Clear the example data' : 'Erase everything'}
        note={isExample ? 'Start with an empty app' : 'Removes all records from this device'}
        onClick={() => openForm({ form: 'erase' })}
      />
      <p className="soft small settings-note">
        {canSync
          ? 'Your records are kept on this device. Syncing also keeps a copy in your own Google Drive, and they are sent nowhere else.'
          : 'Your records are kept only on this device and never sent anywhere. Phone and computer don’t share records yet, so use one of them until sync is added.'}
      </p>
    </Screen>
  );
}

function useBackupStatus(): string {
  const { saved } = useMoney();
  const { lastBackupAt } = saved.device;
  if (!lastBackupAt) return 'Not saved yet. Keep the file somewhere safe, such as your Drive.';
  return `Last saved ${formatDay(toDay(new Date(lastBackupAt)))}${changesSince(saved, lastBackupAt)}`;
}

function useSyncStatus(): string {
  const { saved } = useMoney();
  const { isSyncing } = useSync();
  const { lastSyncedAt, syncEmail } = saved.device;
  if (isSyncing) return 'Syncing…';
  if (!lastSyncedAt) return 'Keeps your phone and computer the same';
  const day = formatDay(toDay(new Date(lastSyncedAt)));
  return `Last synced ${day} as ${syncEmail}${changesSince(saved, lastSyncedAt)}`;
}

function changesSince(saved: Saved, time: number): string {
  const count = countChangesSince(saved, time);
  return count ? `, ${count} ${count === 1 ? 'change' : 'changes'} since` : '';
}

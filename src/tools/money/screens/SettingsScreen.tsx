import { ButtonRow, RowGroup } from '../../../shared/components/Rows';
import { Screen } from '../../../shared/components/Screen';
import { formatDay, toDay, today } from '../../../shared/dates';
import { giveFile } from '../../../shared/files';
import { useOpenForm } from '../state/FormsContext';
import { useMoney } from '../state/MoneyContext';
import { useChooseBackup } from '../state/useChooseBackup';
import { countChangesSince } from '../../../shared/sync/merge';
import { canSync, describeSync, useSync } from '../../../shared/sync/SyncContext';
import { useSaveBackup } from '../state/useSaveBackup';
import { toCsv } from '../storage/csv';

export function SettingsScreen() {
  const { data, saved, money } = useMoney();
  const { family, dollarRate, budgets, mainCurrency } = data.settings;
  const { isExample } = saved.device;
  const openForm = useOpenForm();
  const saveBackup = useSaveBackup();
  const chooseBackup = useChooseBackup();
  const sync = useSync();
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
        <ButtonRow
          title="Sync with Google Drive"
          note={describeSync(sync)}
          onClick={() => void sync.sync()}
        />
      )}
      <RowGroup title="Backup, export and erase">
        <ButtonRow title="Save a backup" note={backupStatus} onClick={saveBackup} />
        <ButtonRow
          title="Open a backup"
          note="Replaces everything on this device"
          onClick={chooseBackup}
        />
        <ButtonRow title="Export entries for Excel" onClick={exportCsv} />
        <ButtonRow
          title={isExample ? 'Clear the example data' : 'Erase everything'}
          note={isExample ? 'Start with an empty app' : 'Removes all records from this device'}
          onClick={() => openForm({ form: 'erase' })}
        />
      </RowGroup>
      <p className="soft small settings-note">
        {saved.device.lastSyncedAt
          ? 'Your records stay on this device and in your own Google Drive.'
          : 'Your records stay on this device.'}
      </p>
    </Screen>
  );
}

function useBackupStatus(): string {
  const { saved } = useMoney();
  const { lastBackupAt } = saved.device;
  if (!lastBackupAt) return 'Not saved yet';
  const count = countChangesSince(saved, lastBackupAt);
  const changes = count ? `, ${count} ${count === 1 ? 'change' : 'changes'} since` : '';
  return `Last saved ${formatDay(toDay(new Date(lastBackupAt)))}${changes}`;
}

import { Icon, TopBar } from '../../../shared/components/TopBar';
import { ADDRESS } from '../addresses';
import { useMoney } from '../state/MoneyContext';
import { canSync, useSync } from '../state/SyncContext';
import { countChangesSince } from '../state/useSaveBackup';

const TABS = [
  [ADDRESS.home, 'Home'],
  [ADDRESS.people, 'People'],
  [ADDRESS.entries, 'Entries'],
  [ADDRESS.reports, 'Reports'],
] as const;

export const MoneyTopBar = ({ current }: { current: string }) => (
  <TopBar name="Money manager" tabs={TABS} settingsAddress={ADDRESS.settings} current={current}>
    <SyncButton />
  </TopBar>
);

/** Shown once the person has synced. A dot means there are changes to sync. */
function SyncButton() {
  const { saved } = useMoney();
  const { sync, isSyncing } = useSync();
  const { lastSyncedAt } = saved.device;
  if (!canSync || !lastSyncedAt) return null;

  const hasChanges = countChangesSince(saved, lastSyncedAt) > 0;
  const name = isSyncing ? 'Syncing' : hasChanges ? 'Sync, changes waiting' : 'Sync';
  return (
    <button
      className={`icon-button sync-button ${isSyncing ? 'is-syncing' : ''}`}
      aria-label={name}
      disabled={isSyncing}
      onClick={() => void sync()}
    >
      <SyncIcon />
      {hasChanges && !isSyncing && <i />}
    </button>
  );
}

const SyncIcon = () => (
  <Icon>
    <path d="M20 11a8 8 0 0 0-14-4.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4.5L20 15M20 20v-5h-5" />
  </Icon>
);

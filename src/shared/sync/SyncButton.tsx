import { Icon } from '../components/TopBar';
import { canSync, useSync } from './SyncContext';

/** Shown once the person has synced. A dot means there are changes to sync. */
export function SyncButton() {
  const { sync, isSyncing, device, waiting } = useSync();
  if (!canSync || !device.lastSyncedAt) return null;

  const hasChanges = waiting > 0;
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

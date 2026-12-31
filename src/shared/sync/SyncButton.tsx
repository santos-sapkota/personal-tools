import { Icon } from '../components/Icon';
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
      <Icon name="sync" />
      {hasChanges && !isSyncing && <i />}
    </button>
  );
}

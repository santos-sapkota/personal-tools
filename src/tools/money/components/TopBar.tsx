import type { ReactNode } from 'react';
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

/** The tabs: across the top on a computer, along the bottom on a phone. */
export function TopBar({ current }: { current: string }) {
  const markCurrent = (address: string) => (address === current ? 'page' : undefined);
  return (
    <header className="top-bar">
      <div>
        <b className="top-bar-name number">Money manager</b>
        <nav className="tabs" aria-label="Sections">
          {TABS.map(([address, name]) => (
            <a key={address} href={address} aria-current={markCurrent(address)}>
              {name}
            </a>
          ))}
        </nav>
        <SyncButton />
        <a
          className="icon-button"
          href={ADDRESS.settings}
          aria-label="Settings"
          aria-current={markCurrent(ADDRESS.settings)}
        >
          <SettingsIcon />
        </a>
      </div>
    </header>
  );
}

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

const SettingsIcon = () => (
  <Icon>
    <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
    <circle cx="16" cy="7" r="3" />
    <circle cx="8" cy="17" r="3" />
  </Icon>
);

const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

import { ADDRESS } from '../addresses';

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
        <a
          className="settings-link"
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

const SettingsIcon = () => (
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
    <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
    <circle cx="16" cy="7" r="3" />
    <circle cx="8" cy="17" r="3" />
  </svg>
);

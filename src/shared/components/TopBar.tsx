import type { ReactNode } from 'react';

interface Props {
  /** The tool's name. It leads back to the list of tools. */
  name: string;
  tabs: readonly (readonly [address: string, name: string])[];
  settingsAddress: string;
  /** The address of the tab or settings screen that is showing. */
  current: string;
  /** More buttons, shown before settings. */
  children?: ReactNode;
}

/** The tabs: across the top on a computer, along the bottom on a phone. */
export function TopBar({ name, tabs, settingsAddress, current, children }: Props) {
  const markCurrent = (address: string) => (address === current ? 'page' : undefined);
  return (
    <header className="top-bar">
      <div>
        <a className="top-bar-name number" href="#/" aria-label={`${name}, see all tools`}>
          <span aria-hidden="true">‹</span> {name}
        </a>
        <nav className="tabs" aria-label="Sections">
          {tabs.map(([address, tab]) => (
            <a key={address} href={address} aria-current={markCurrent(address)}>
              {tab}
            </a>
          ))}
        </nav>
        <div className="top-bar-buttons">
          {children}
          <a
            className="icon-button"
            href={settingsAddress}
            aria-label="Settings"
            aria-current={markCurrent(settingsAddress)}
          >
            <Icon>
              <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
              <circle cx="16" cy="7" r="3" />
              <circle cx="8" cy="17" r="3" />
            </Icon>
          </a>
        </div>
      </div>
    </header>
  );
}

export const Icon = ({ children }: { children: ReactNode }) => (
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

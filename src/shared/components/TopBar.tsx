import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

interface Props {
  /** The tool's name. It leads back to the list of tools. */
  name: string;
  tabs: readonly (readonly [address: string, name: string, icon: IconName])[];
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
          {tabs.map(([address, tab, icon]) => (
            <a key={address} href={address} aria-current={markCurrent(address)}>
              <Icon name={icon} />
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
            <Icon name="settings" />
          </a>
        </div>
      </div>
    </header>
  );
}

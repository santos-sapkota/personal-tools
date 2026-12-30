import { TopBar } from '../../../shared/components/TopBar';
import { SyncButton } from '../../../shared/sync/SyncButton';
import { ADDRESS } from '../addresses';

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

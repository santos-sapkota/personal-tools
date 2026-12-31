import { TopBar } from '../../../shared/components/TopBar';
import { SyncButton } from '../../../shared/sync/SyncButton';
import { ADDRESS } from '../addresses';

const TABS = [
  [ADDRESS.home, 'Home', 'home'],
  [ADDRESS.people, 'People', 'people'],
  [ADDRESS.entries, 'History', 'history'],
  [ADDRESS.reports, 'Reports', 'chart'],
] as const;

export const MoneyTopBar = ({ current }: { current: string }) => (
  <TopBar name="Money manager" tabs={TABS} settingsAddress={ADDRESS.settings} current={current}>
    <SyncButton />
  </TopBar>
);

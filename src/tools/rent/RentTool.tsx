import { TopBar } from '../../shared/components/TopBar';
import { thisNepaliMonth } from '../../shared/nepaliDates';
import { SyncButton } from '../../shared/sync/SyncButton';
import { ADDRESS } from './addresses';
import './rent.css';
import { BillScreen } from './screens/BillScreen';
import { FloorScreen } from './screens/FloorScreen';
import { FloorsScreen } from './screens/FloorsScreen';
import { MonthScreen } from './screens/MonthScreen';
import { RatesScreen } from './screens/RatesScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SetupScreen } from './screens/SetupScreen';
import { FormsProvider } from './state/FormsContext';
import { RentProvider, useRent } from './state/RentContext';

const TABS = [
  [ADDRESS.month, 'Bills', 'document'],
  [ADDRESS.floors, 'Floors', 'layers'],
  [ADDRESS.rates, 'Rates', 'tag'],
] as const;

export function RentTool({ place }: { place: string[] }) {
  const current =
    Object.values(ADDRESS).find((address) => address.endsWith(`/${place[0]}`)) ?? ADDRESS.month;
  return (
    <RentProvider>
      <FormsProvider>
        <TopBar
          name="Rent manager"
          tabs={TABS}
          settingsAddress={ADDRESS.settings}
          current={current}
        >
          <SyncButton />
        </TopBar>
        <CurrentScreen place={place} />
      </FormsProvider>
    </RentProvider>
  );
}

function CurrentScreen({ place: [screen, first, second] }: { place: string[] }) {
  const { data } = useRent();
  if (screen === 'settings') return <SettingsScreen />;
  if (!data.floors.length) return <SetupScreen />;
  switch (screen) {
    case 'floors':
      return first ? <FloorScreen floorId={first} /> : <FloorsScreen />;
    case 'rates':
      return <RatesScreen />;
    default: {
      const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(first ?? '') ? first : thisNepaliMonth();
      return second ? (
        <BillScreen tenantId={second} month={month} />
      ) : (
        <MonthScreen month={month} />
      );
    }
  }
}

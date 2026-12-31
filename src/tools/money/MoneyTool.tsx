import { ADDRESS } from './addresses';
import { MoneyTopBar } from './components/MoneyTopBar';
import './money.css';
import { AddEntryShortcut } from './screens/AddEntryShortcut';
import { EntriesScreen } from './screens/EntriesScreen';
import { HomeScreen } from './screens/HomeScreen';
import { PeopleScreen } from './screens/PeopleScreen';
import { PersonScreen } from './screens/PersonScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ReportsScreen } from './screens/reports/ReportsScreen';
import { FormsProvider } from './state/FormsContext';
import { MoneyProvider } from './state/MoneyContext';

export function MoneyTool({ place }: { place: string[] }) {
  return (
    <MoneyProvider>
      <FormsProvider>
        <MoneyTopBar current={addressOf(place[0])} />
        <CurrentScreen place={place} />
      </FormsProvider>
    </MoneyProvider>
  );
}

const addressOf = (screen: string | undefined) =>
  Object.values(ADDRESS).find((address) => address.endsWith(`/${screen}`)) ?? ADDRESS.home;

function CurrentScreen({ place: [screen, detail] }: { place: string[] }) {
  switch (screen) {
    case 'people':
      return detail ? <PersonScreen person={detail} /> : <PeopleScreen />;
    case 'entries':
      return <EntriesScreen key={detail} accountId={detail} />;
    case 'reports':
      return <ReportsScreen report={detail} />;
    case 'settings':
      return <SettingsScreen />;
    case 'add':
      return <AddEntryShortcut />;
    default:
      return <HomeScreen />;
  }
}

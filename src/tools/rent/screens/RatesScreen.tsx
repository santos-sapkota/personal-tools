import { Screen } from '../../../shared/components/Screen';
import { RateList } from '../components/RateList';
import { SHARED_RATES } from '../model/choices';

export const RatesScreen = () => (
  <Screen title="Rates">
    <p className="soft">The same for every floor. Rent is set on each floor.</p>
    {SHARED_RATES.map((kind) => (
      <RateList key={kind} kind={kind} />
    ))}
  </Screen>
);

import { Screen } from '../../../shared/components/Screen';
import { nepaliMonthsText, thisNepaliMonth } from '../../../shared/nepaliDates';
import { RateList } from '../components/RateList';
import { ChargeForm } from '../forms/ChargeForm';
import { STARTING_TYPES, TYPE_NAMES } from '../model/choices';
import type { Charge, RentData } from '../model/types';
import { rateIn } from '../rules/prices';
import { newestTenant } from '../rules/tenants';
import { useOpenForm } from '../state/FormsContext';
import { useRent } from '../state/RentContext';

/** Everything tenants pay for besides rent. */
export function RatesScreen() {
  const { data } = useRent();
  const openForm = useOpenForm();
  return (
    <Screen title="Rates">
      <p className="soft">The same for every floor that pays them. Rent is set on each floor.</p>
      {data.charges.map((charge) => (
        <RateList
          key={charge.id}
          title={charge.name}
          note={describe(data, charge)}
          chargeId={charge.id}
          usualType={STARTING_TYPES[charge.id] ?? 'monthly'}
        >
          <button
            onClick={() => openForm((onClose) => <ChargeForm charge={charge} onClose={onClose} />)}
          >
            Edit item
          </button>
        </RateList>
      ))}
      <button
        className="link"
        onClick={() => openForm((onClose) => <ChargeForm onClose={onClose} />)}
      >
        Add an item
      </button>
    </Screen>
  );
}

/** "Fixed each month · Second floor · Poush, Magh, Falgun" */
function describe(data: RentData, charge: Charge): string {
  const type =
    rateIn(data, charge.id, thisNepaliMonth())?.type ?? STARTING_TYPES[charge.id] ?? 'monthly';
  const payers = data.floors.filter((floor) =>
    newestTenant(data, floor.id)?.chargeIds.includes(charge.id),
  );
  const who =
    payers.length === data.floors.length
      ? ''
      : payers.map((floor) => floor.name).join(', ') || 'Nobody pays this';
  return [TYPE_NAMES[type], who, nepaliMonthsText(charge.months)].filter(Boolean).join(' · ');
}

import { LinkRow } from '../../../shared/components/Rows';
import { Screen } from '../../../shared/components/Screen';
import { thisNepaliMonth } from '../../../shared/nepaliDates';
import { floorAddress } from '../addresses';
import { rupees } from '../components/rupees';
import { MoveInForm } from '../forms/MoveInForm';
import { rateIn } from '../rules/bills';
import { newestTenant } from '../rules/tenants';
import { useOpenForm } from '../state/FormsContext';
import { useRent } from '../state/RentContext';

export function FloorsScreen() {
  const { data } = useRent();
  const openForm = useOpenForm();
  return (
    <Screen title="Floors">
      {data.floors.map((floor) => {
        const tenant = newestTenant(data, floor.id);
        return (
          <LinkRow
            key={floor.id}
            href={floorAddress(floor.id)}
            title={floor.name}
            note={tenant?.name}
            value={tenant && rupees(rateIn(data, 'rent', thisNepaliMonth(), tenant.id))}
          />
        );
      })}
      <button
        className="link"
        onClick={() => openForm((onClose) => <MoveInForm onClose={onClose} />)}
      >
        Add a floor
      </button>
    </Screen>
  );
}

import { LinkRow } from '../../../shared/components/Rows';
import { Screen } from '../../../shared/components/Screen';
import { formatNepaliMonth, nepaliMonthName } from '../../../shared/nepaliDates';
import { ADDRESS, billAddress } from '../addresses';
import { RateList } from '../components/RateList';
import { rupees } from '../components/rupees';
import { FloorForm } from '../forms/FloorForm';
import { MoveInForm } from '../forms/MoveInForm';
import type { Floor, Tenant } from '../model/types';
import { workOutBills } from '../rules/bills';
import { statusOf } from '../rules/describe';
import { useOpenForm } from '../state/FormsContext';
import { useRent } from '../state/RentContext';

/** One floor: who lives there, their rent, and every bill so far. */
export function FloorScreen({ floorId }: { floorId: string }) {
  const { data } = useRent();
  const openForm = useOpenForm();
  const floor = data.floors.find((floor) => floor.id === floorId);
  const tenants = data.tenants.filter((tenant) => tenant.floorId === floorId).reverse();
  const [current] = tenants;
  if (!floor || !current) return <p className="screen">This floor isn’t here any more.</p>;

  return (
    <Screen
      title={floor.name}
      action={
        <button
          onClick={() =>
            openForm((onClose) => <FloorForm floor={floor} tenant={current} onClose={onClose} />)
          }
        >
          Edit
        </button>
      }
    >
      <a className="back-link bill-back" href={ADDRESS.floors}>
        ‹ Floors
      </a>
      <p className="soft">{describe(floor, current)}</p>
      <RateList kind="rent" tenantId={current.id} />
      {tenants.map((tenant) => (
        <TenantBills key={tenant.id} tenant={tenant} isCurrent={tenant === current} />
      ))}
      <button
        className="wide"
        onClick={() => openForm((onClose) => <MoveInForm floor={floor} onClose={onClose} />)}
      >
        New tenant moves in
      </button>
    </Screen>
  );
}

function TenantBills({ tenant, isCurrent }: { tenant: Tenant; isCurrent: boolean }) {
  const { data } = useRent();
  const bills = workOutBills(data, tenant).reverse();
  return (
    <>
      <h2 className="section-title">
        {isCurrent ? 'Bills' : `${tenant.name || 'Earlier tenant'}, moved out`}
      </h2>
      {bills.map((worked) => (
        <LinkRow
          key={worked.bill.id}
          href={billAddress(tenant.id, worked.bill.month)}
          title={formatNepaliMonth(worked.bill.month)}
          note={`${worked.electricity.units} units`}
          value={rupees(worked.due)}
          valueNote={statusOf(worked)}
        />
      ))}
      {!bills.length && <p className="soft">None yet.</p>}
    </>
  );
}

function describe(floor: Floor, tenant: Tenant): string {
  const solar = [...floor.solarMonths]
    .sort((a, b) => a - b)
    .map((month) => nepaliMonthName(`2083-${String(month).padStart(2, '0')}`));
  return [
    tenant.name,
    `Since ${formatNepaliMonth(tenant.firstMonth)}`,
    tenant.takesMilk ? 'Takes milk' : 'No milk',
    solar.length ? `Solar in ${solar.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

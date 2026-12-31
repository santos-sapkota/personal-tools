import { LinkRow } from '../../../shared/components/Rows';
import { Screen } from '../../../shared/components/Screen';
import { formatNepaliMonth } from '../../../shared/nepaliDates';
import { ADDRESS, billAddress } from '../addresses';
import { RateList } from '../components/RateList';
import { rupees } from '../components/rupees';
import { FloorForm } from '../forms/FloorForm';
import { MoveInForm } from '../forms/MoveInForm';
import { RENT } from '../model/choices';
import type { RentData, Tenant } from '../model/types';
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
      <p className="soft">{describe(data, current)}</p>
      <RateList title="Rent" chargeId={RENT} tenantId={current.id} usualType="monthly" />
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
          note={`${worked.meter.units} units`}
          value={rupees(worked.due)}
          valueNote={statusOf(worked)}
        />
      ))}
      {!bills.length && <p className="soft">None yet.</p>}
    </>
  );
}

function describe(data: RentData, tenant: Tenant): string {
  const paysFor = data.charges
    .filter((charge) => tenant.chargeIds.includes(charge.id))
    .map((charge) => charge.name);
  return [
    tenant.name,
    `Since ${formatNepaliMonth(tenant.firstMonth)}`,
    paysFor.length ? `Pays for ${paysFor.join('; ')}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

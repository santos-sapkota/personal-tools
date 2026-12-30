import { Stepper } from '../../../shared/components/Choosers';
import { SumLine } from '../../../shared/components/Figures';
import { LinkRow } from '../../../shared/components/Rows';
import { addNepaliMonths, formatNepaliMonth, type NepaliMonth } from '../../../shared/nepaliDates';
import { sum } from '../../../shared/numbers';
import { billAddress, monthAddress } from '../addresses';
import { rupees } from '../components/rupees';
import type { RentData } from '../model/types';
import { findWorkedBill, workOutBills } from '../rules/bills';
import { floorName, statusOf } from '../rules/describe';
import { tenantsIn } from '../rules/tenants';
import { useRent } from '../state/RentContext';
import { RentNotices } from './RentNotices';

/** Every floor's bill for one month. */
export function MonthScreen({ month }: { month: NepaliMonth }) {
  const { data } = useRent();
  const rows = tenantsIn(data, month).map((tenant) => ({
    tenant,
    worked: findWorkedBill(data, tenant, month),
  }));
  const ready = rows.flatMap(({ worked }) => worked ?? []);
  const received = sum(ready.map(({ bill }) => bill.received ?? 0));

  return (
    <main className="screen">
      <RentNotices />
      <Stepper
        label={formatNepaliMonth(month)}
        unit="month"
        onStep={(step) => (location.hash = monthAddress(addNepaliMonths(month, step)))}
      />
      <div className="month-rows">
        {rows.map(({ tenant, worked }) => (
          <LinkRow
            key={tenant.id}
            href={billAddress(tenant.id, month)}
            title={floorName(data, tenant)}
            note={tenant.name}
            value={worked ? rupees(worked.due) : 'Add reading'}
            valueNote={worked && statusOf(worked)}
          />
        ))}
        {!rows.length && <p className="soft">Nobody was renting this month.</p>}
      </div>
      {ready.length > 0 && (
        <>
          <SumLine label="Received" value={rupees(received)} />
          <SumLine
            isTotal
            label={
              ready.length === rows.length ? 'All bills' : `${ready.length} of ${rows.length} bills`
            }
            value={rupees(sum(ready.map(({ due }) => due)))}
          />
        </>
      )}
      <EarlierUnpaid data={data} month={month} />
    </main>
  );
}

/** Bills from earlier months that nobody has marked as paid. */
function EarlierUnpaid({ data, month }: { data: RentData; month: NepaliMonth }) {
  const unpaid = data.tenants.flatMap((tenant) =>
    workOutBills(data, tenant)
      .filter(({ bill }) => bill.month < month && bill.received === null)
      .map((worked) => ({ tenant, worked })),
  );
  if (!unpaid.length) return null;
  return (
    <>
      <h2 className="section-title">Not paid yet</h2>
      {unpaid.map(({ tenant, worked }) => (
        <LinkRow
          key={worked.bill.id}
          href={billAddress(tenant.id, worked.bill.month)}
          title={floorName(data, tenant)}
          note={formatNepaliMonth(worked.bill.month)}
          value={rupees(worked.due)}
        />
      ))}
    </>
  );
}

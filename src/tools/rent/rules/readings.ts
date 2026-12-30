import type { NepaliMonth } from '../../../shared/nepaliDates';
import type { RentData, Tenant } from '../model/types';
import { workOutBills } from './bills';

/** The meter readings on either side of a month. The month's own reading has to fit between. */
export function readingsAround(data: RentData, tenant: Tenant, month: NepaliMonth) {
  const bills = data.bills.filter((bill) => bill.tenantId === tenant.id);
  return {
    before: bills.filter((bill) => bill.month < month).at(-1)?.reading ?? tenant.startReading,
    after: bills.find((bill) => bill.month > month)?.reading ?? null,
  };
}

/** The meter at the end of the newest bill. */
export const lastReading = (data: RentData, tenant: Tenant): number =>
  data.bills.filter((bill) => bill.tenantId === tenant.id).at(-1)?.reading ?? tenant.startReading;

/** Something odd about the units, worth a second look before sending. Null when they seem fine. */
export function unusualUnits(
  data: RentData,
  tenant: Tenant,
  month: NepaliMonth,
  units: number,
): string | null {
  if (units === 0) return 'Same as last time. Was the meter read?';
  const earlier = workOutBills(data, tenant)
    .filter((worked) => worked.bill.month < month)
    .slice(-6)
    .map((worked) => worked.electricity.units);
  if (!earlier.length) return null;
  const usual = Math.round(earlier.reduce((total, one) => total + one, 0) / earlier.length);
  return units > 30 && units > usual * 2.5 ? `Much more than the usual ${usual}. Check it.` : null;
}

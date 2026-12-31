import type { Change, Item, Saved } from '../../../shared/storage/itemDatabase';
import type { NepaliMonth } from '../../../shared/nepaliDates';
import { RENT } from '../model/choices';
import type { Bill, Charge, ChargeType, Floor, Rate, RentData, Tenant } from '../model/types';

export type RentValue = Floor | Tenant | Charge | Rate | Bill;
export type RentItem = Item<RentValue>;
export type RentChange = Change<RentValue>;

export type RentSaved = Saved<RentValue>;

export const floorChange = (floor: Floor): RentChange => ({
  key: `floor:${floor.id}`,
  value: floor,
});
export const tenantChange = (tenant: Tenant): RentChange => ({
  key: `tenant:${tenant.id}`,
  value: tenant,
});
export const chargeChange = (charge: Charge): RentChange => ({
  key: `charge:${charge.id}`,
  value: charge,
});
export const rateChange = (rate: Rate): RentChange => ({ key: `rate:${rate.id}`, value: rate });
export const billChange = (bill: Bill): RentChange => ({ key: `bill:${bill.id}`, value: bill });

export const deletion = (change: RentChange): RentChange => ({ key: change.key, value: null });

/** One bill for each tenant and month, so two devices can't make two of the same. */
export const billId = (tenantId: string, month: NepaliMonth) => `${tenantId}-${month}`;

/** One rate for each start month, so setting it again corrects it. */
export const newRate = (
  chargeId: string,
  type: ChargeType,
  from: NepaliMonth,
  amount: number,
  tenantId: string | null = null,
): Rate => ({
  id: [chargeId, tenantId, from].filter(Boolean).join('-'),
  chargeId,
  tenantId,
  from,
  type,
  amount,
});

export const newRent = (tenantId: string, from: NepaliMonth, amount: number): Rate =>
  newRate(RENT, 'monthly', from, amount, tenantId);

/** Builds what the screens use from the saved items. */
export function toRentData(items: Iterable<RentItem>): RentData {
  const data: RentData = { floors: [], tenants: [], charges: [], rates: [], bills: [] };
  for (const { key, value } of items) {
    if (value === null) continue;
    if (key.startsWith('floor:')) data.floors.push(value as Floor);
    if (key.startsWith('tenant:')) data.tenants.push(value as Tenant);
    if (key.startsWith('charge:')) data.charges.push(value as Charge);
    if (key.startsWith('rate:')) data.rates.push(value as Rate);
    if (key.startsWith('bill:')) data.bills.push(value as Bill);
  }
  data.floors.sort((a, b) => a.order - b.order);
  data.tenants.sort(
    (a, b) =>
      a.firstMonth.localeCompare(b.firstMonth) || Number(a.firstIsHalf) - Number(b.firstIsHalf),
  );
  data.charges.sort((a, b) => a.order - b.order);
  data.rates.sort((a, b) => a.from.localeCompare(b.from));
  data.bills.sort((a, b) => a.month.localeCompare(b.month));
  return data;
}

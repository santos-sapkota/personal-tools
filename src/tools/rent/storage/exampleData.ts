import {
  addNepaliMonths,
  daysInNepaliMonth,
  thisNepaliMonth,
  type NepaliMonth,
} from '../../../shared/nepaliDates';
import type { Bill, Floor, Tenant } from '../model/types';
import { findWorkedBill, ratesIn } from '../rules/bills';
import {
  billChange,
  billId,
  floorChange,
  newRate,
  rateChange,
  tenantChange,
  toRentData,
  type RentChange,
  type RentItem,
} from './items';

const MONTHS = 4;

/** Made-up floors, with bills for the last few months. */
export function exampleItems(): Map<string, RentItem> {
  const first = addNepaliMonths(thisNepaliMonth(), -MONTHS);
  const people = [
    { name: 'Asha', floor: 'Ground floor', rent: 12_000, takesMilk: false, units: 42 },
    { name: 'Bikash', floor: 'First floor', rent: 15_000, takesMilk: true, units: 65 },
    { name: 'Chandra', floor: 'Top floor', rent: 14_000, takesMilk: true, units: 53 },
  ];
  const floors = people.map(({ floor }, i): Floor => ({
    id: `floor-${i}`,
    name: floor,
    solarMonths: i === 2 ? [9, 10, 11] : [],
    order: i,
  }));
  const tenants = people.map(({ name, takesMilk }, i): Tenant => ({
    id: `tenant-${i}`,
    floorId: `floor-${i}`,
    name,
    takesMilk,
    firstMonth: first,
    firstIsHalf: false,
    lastMonth: null,
    lastIsHalf: false,
    startReading: 1000 * (i + 1),
    startAdvance: 0,
  }));
  const changes: RentChange[] = [
    ...floors.map(floorChange),
    ...tenants.map(tenantChange),
    ...[
      ...people.map(({ rent }, i) => newRate('rent', first, rent, `tenant-${i}`)),
      newRate('extra', first, 800),
      newRate('electricity', first, 12),
      newRate('vat', first, 5),
      newRate('vat', thisNepaliMonth(), 1),
      newRate('milk', first, 100),
      newRate('solar', first, 250),
    ].map(rateChange),
  ];

  for (let monthsAgo = MONTHS; monthsAgo > 0; monthsAgo--) {
    const month = addNepaliMonths(thisNepaliMonth(), -monthsAgo);
    tenants.forEach((tenant, i) => {
      const reading = tenant.startReading + people[i].units * (MONTHS + 1 - monthsAgo);
      const isPaid = monthsAgo > 1 || i === 0;
      const bill = exampleBill(tenant, month, reading);
      changes.push(billChange(isPaid ? paid(bill, tenant, changes) : bill));
    });
  }
  return toItems(changes);
}

const exampleBill = (tenant: Tenant, month: NepaliMonth, reading: number): Bill => ({
  id: billId(tenant.id, month),
  tenantId: tenant.id,
  month,
  reading,
  milkQuantity: tenant.takesMilk ? daysInNepaliMonth(month) : 0,
  milkAtNewPrice: null,
  sharedAt: Date.now(),
  received: null,
  paidRates: null,
});

/** The same bill, paid in full, going by everything added so far. */
function paid(bill: Bill, tenant: Tenant, soFar: RentChange[]): Bill {
  const data = toRentData(toItems([...soFar, billChange(bill)]).values());
  const { due } = findWorkedBill(data, tenant, bill.month)!;
  return { ...bill, received: due, paidRates: ratesIn(data, tenant, bill.month) };
}

const toItems = (changes: RentChange[]): Map<string, RentItem> =>
  new Map(changes.map((change, i) => [change.key, { ...change, changedAt: Date.now() + i }]));

import {
  addNepaliMonths,
  daysInNepaliMonth,
  thisNepaliMonth,
  type NepaliMonth,
} from '../../../shared/nepaliDates';
import { STARTING_CHARGES, STARTING_TYPES } from '../model/choices';
import type { Bill, Floor, Tenant } from '../model/types';
import { findWorkedBill } from '../rules/bills';
import { pricesIn } from '../rules/prices';
import {
  billChange,
  billId,
  chargeChange,
  floorChange,
  newRate,
  newRent,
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
    order: i,
  }));
  const tenants = people.map(({ name, takesMilk }, i): Tenant => ({
    id: `tenant-${i}`,
    floorId: `floor-${i}`,
    name,
    chargeIds: [
      ...['extra', 'electricity', 'vat'],
      ...(takesMilk ? ['milk'] : []),
      ...(i === 2 ? ['solar'] : []),
    ],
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
    ...STARTING_CHARGES.map((charge) =>
      chargeChange(charge.id === 'solar' ? { ...charge, months: [9, 10, 11] } : charge),
    ),
    ...[
      ...people.map(({ rent }, i) => newRent(`tenant-${i}`, first, rent)),
      startingRate('extra', first, 800),
      startingRate('electricity', first, 12),
      startingRate('vat', first, 5),
      startingRate('vat', thisNepaliMonth(), 1),
      startingRate('milk', first, 100),
      startingRate('solar', first, 250),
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

const startingRate = (chargeId: string, from: NepaliMonth, amount: number) =>
  newRate(chargeId, STARTING_TYPES[chargeId], from, amount);

const exampleBill = (tenant: Tenant, month: NepaliMonth, reading: number): Bill => ({
  id: billId(tenant.id, month),
  tenantId: tenant.id,
  month,
  reading,
  quantities: tenant.chargeIds.includes('milk') ? { milk: daysInNepaliMonth(month) } : {},
  atNewPrice: {},
  sharedAt: Date.now(),
  received: null,
  paidPrices: null,
});

/** The same bill, paid in full, going by everything added so far. */
function paid(bill: Bill, tenant: Tenant, soFar: RentChange[]): Bill {
  const data = toRentData(toItems([...soFar, billChange(bill)]).values());
  const { due } = findWorkedBill(data, tenant, bill.month)!;
  return { ...bill, received: due, paidPrices: pricesIn(data, tenant, bill.month) };
}

const toItems = (changes: RentChange[]): Map<string, RentItem> =>
  new Map(changes.map((change, i) => [change.key, { ...change, changedAt: Date.now() + i }]));

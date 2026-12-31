import { STARTING_CHARGES } from '../model/choices';
import type { Bill, RentData, Tenant } from '../model/types';
import { billId, newRate, newRent } from '../storage/items';

/** Made-up numbers, so that tests stay easy to check by hand. */
export const tenant: Tenant = {
  id: 'asha',
  floorId: 'top',
  name: 'Asha',
  chargeIds: ['extra', 'electricity', 'vat', 'solar', 'milk'],
  firstMonth: '2083-07',
  firstIsHalf: false,
  lastMonth: null,
  lastIsHalf: false,
  startReading: 100,
  startAdvance: 0,
};

export const bill = (month: string, reading: number, more: Partial<Bill> = {}): Bill => ({
  id: billId(tenant.id, month),
  tenantId: tenant.id,
  month,
  reading,
  quantities: {},
  atNewPrice: {},
  sharedAt: null,
  received: null,
  paidPrices: null,
  ...more,
});

export const rentData = (bills: Bill[], more: Partial<RentData> = {}): RentData => ({
  floors: [{ id: 'top', name: 'Top floor', order: 1 }],
  tenants: [tenant],
  charges: STARTING_CHARGES.map((charge) =>
    charge.id === 'solar' ? { ...charge, months: [9, 10, 11] } : charge,
  ),
  rates: [
    newRent(tenant.id, '2083-07', 10_000),
    newRate('extra', 'monthly', '2083-07', 500),
    newRate('electricity', 'unit', '2083-07', 10),
    newRate('vat', 'percent', '2083-07', 5),
    newRate('vat', 'percent', '2083-09', 0),
    newRate('milk', 'quantity', '2083-07', 100),
    newRate('solar', 'monthly', '2083-07', 200),
  ],
  bills,
  ...more,
});

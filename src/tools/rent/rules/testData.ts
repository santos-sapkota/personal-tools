import type { Bill, RentData, Tenant } from '../model/types';
import { billId, newRate } from '../storage/items';

/** Made-up numbers, so that tests stay easy to check by hand. */
export const tenant: Tenant = {
  id: 'asha',
  floorId: 'top',
  name: 'Asha',
  takesMilk: true,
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
  milkQuantity: 0,
  milkAtNewPrice: null,
  sharedAt: null,
  received: null,
  paidRates: null,
  ...more,
});

export const rentData = (bills: Bill[], more: Partial<RentData> = {}): RentData => ({
  floors: [{ id: 'top', name: 'Top floor', solarMonths: [9, 10, 11], order: 1 }],
  tenants: [tenant],
  rates: [
    newRate('rent', '2083-07', 10_000, tenant.id),
    newRate('extra', '2083-07', 500),
    newRate('electricity', '2083-07', 10),
    newRate('vat', '2083-07', 5),
    newRate('vat', '2083-09', 0),
    newRate('milk', '2083-07', 100),
    newRate('solar', '2083-07', 200),
  ],
  bills,
  ...more,
});

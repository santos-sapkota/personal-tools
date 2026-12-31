import { expect, it } from 'vitest';
import { bill, rentData } from '../rules/testData';
import { readBackup, writeBackup } from './backup';
import {
  billChange,
  chargeChange,
  floorChange,
  rateChange,
  tenantChange,
  toRentData,
} from './items';

const data = rentData([bill('2083-07', 150)]);
const items = [
  ...data.floors.map(floorChange),
  ...data.tenants.map(tenantChange),
  ...data.charges.map(chargeChange),
  ...data.rates.map(rateChange),
  ...data.bills.map(billChange),
].map((change, index) => ({ ...change, changedAt: index }));

it('gives back what was saved', () => {
  expect(toRentData(readBackup(writeBackup(items)).items.values())).toEqual(toRentData(items));
});

it('refuses a damaged file, or one with a missing tenant', () => {
  expect(() => readBackup('{}')).toThrow('nothing was changed');
  const withoutTenant = items.filter((item) => !item.key.startsWith('tenant:'));
  expect(() => readBackup(writeBackup(withoutTenant))).toThrow('nothing was changed');
  const damaged = items.map((item) =>
    item.key.startsWith('bill:') ? { ...item, value: { ...item.value!, reading: 'x' } } : item,
  );
  expect(() => readBackup(writeBackup(damaged as typeof items))).toThrow('nothing was changed');
});

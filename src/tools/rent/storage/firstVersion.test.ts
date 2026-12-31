import { expect, it } from 'vitest';
import { workOutBills } from '../rules/bills';
import { noteText, writeNote } from '../rules/note';
import { readBackup } from './backup';
import { upgradeItems } from './firstVersion';
import { toRentData, type RentItem } from './items';

const rates = { rent: 10_000, extra: 500, electricity: 10, vat: 5, milk: 100, solar: 200 };
const bill = { tenantId: 't', milkAtNewPrice: null, sharedAt: null, received: null };
const values: Record<string, object> = {
  'floor:f': { id: 'f', name: 'Top', solarMonths: [9, 10], order: 0 },
  'tenant:t': {
    ...{ id: 't', floorId: 'f', name: '', takesMilk: true, firstMonth: '2083-08' },
    ...{ firstIsHalf: false, lastMonth: null, lastIsHalf: false },
    ...{ startReading: 100, startAdvance: 0 },
  },
  ...Object.fromEntries(
    Object.entries(rates).map(([kind, amount]) => [
      `rate:${kind}`,
      { id: kind, kind, tenantId: kind === 'rent' ? 't' : null, from: '2083-08', amount },
    ]),
  ),
  'bill:a': {
    ...{ ...bill, id: 'a', month: '2083-08', reading: 150, milkQuantity: 29 },
    ...{ received: 13_925, paidRates: rates },
  },
  'bill:b': { ...bill, id: 'b', month: '2083-09', reading: 200, milkQuantity: 0, paidRates: null },
};
const items = Object.entries(values).map(([key, value], i) => ({ key, value, changedAt: i + 10 }));
const oldItems = () => new Map(items.map((item) => [item.key, item as unknown as RentItem]));

it('turns the fixed charges into charges with types, and every bill stays the same', () => {
  const data = toRentData(upgradeItems(oldItems()).values());
  const [paid, open] = workOutBills(data, data.tenants[0]);
  expect(paid).toMatchObject({ due: 13_925, leftOver: 0 });
  expect(open.due).toBe(10_000 + 500 + 525 + 200);
  expect(noteText(writeNote(open))).toContain('सोलार - 200\nदुध - (0 * 100) = 0');
});

it('keeps the times of changes, so two devices that convert separately agree', () => {
  const upgraded = upgradeItems(oldItems());
  expect(upgraded.get('bill:a')?.changedAt).toBe(oldItems().get('bill:a')?.changedAt);
  expect(JSON.stringify([...upgraded])).toBe(JSON.stringify([...upgradeItems(oldItems())]));
  expect(upgradeItems(upgraded)).toBe(upgraded);
});

it('opens a backup from the first version, but not one from a newer app', () => {
  const file = { app: 'rent-manager', version: 1, savedAt: '2026-12-30T00:00:00Z', items };
  expect(readBackup(JSON.stringify(file)).items.has('charge:milk')).toBe(true);
  expect(() => readBackup(JSON.stringify({ ...file, version: 3 }))).toThrow('newer version');
});

import { describe, expect, it } from 'vitest';
import { newRate } from '../storage/items';
import { findWorkedBill, ratesIn, workOutBills } from './bills';
import { noteText, writeNote } from './note';
import { readingsAround, unusualUnits } from './readings';
import { movedOut, tenantsIn } from './tenants';
import { bill, rentData, tenant } from './testData';

const only = (data = rentData([bill('2083-07', 150)])) => workOutBills(data, tenant)[0];

describe('a bill', () => {
  it('adds rent, charges, electricity with VAT and milk', () => {
    const worked = only(rentData([bill('2083-07', 150, { milkQuantity: 30 })]));
    expect(worked.electricity).toMatchObject({ units: 50, amount: 500, vat: 25 });
    expect(worked.due).toBe(10_000 + 500 + 525 + 3000);
  });

  it('drops the paisa', () => {
    // 51 units are 510, and 5% of that is 25.50.
    expect(only(rentData([bill('2083-07', 151)])).electricity.vat).toBe(25);
  });

  it('leaves milk out for someone who takes none', () => {
    const noMilk = { ...tenant, takesMilk: false };
    const data = rentData([bill('2083-07', 150, { milkQuantity: 30 })], { tenants: [noMilk] });
    expect(workOutBills(data, noMilk)[0]).toMatchObject({ milk: [], due: 11_025 });
  });

  it('charges milk at two prices when it changed during the month', () => {
    const milk = { milkQuantity: 10, milkAtNewPrice: { quantity: 20, rate: 110 } };
    const worked = only(rentData([bill('2083-07', 100, milk)]));
    expect(worked.due).toBe(10_500 + 1000 + 2200);
    expect(writeNote(worked).lines).toContain('दुध - (10 * 100) + (20 * 110) = 3,200');
  });

  it('adds solar only in its months', () => {
    const [mangshir, poush] = workOutBills(
      rentData([bill('2083-08', 100), bill('2083-09', 100)]),
      tenant,
    );
    expect(mangshir.solar).toBeNull();
    expect(poush.solar).toBe(200);
  });

  it('halves rent and charges, but not electricity, when someone moves in mid-month', () => {
    const newcomer = { ...tenant, firstIsHalf: true };
    const data = rentData([bill('2083-07', 150)], { tenants: [newcomer] });
    expect(workOutBills(data, newcomer)[0].due).toBe(5000 + 250 + 525);
  });
});

describe('rates', () => {
  it('start in their month and leave earlier bills alone', () => {
    const data = rentData([bill('2083-08', 200), bill('2083-09', 300)]);
    expect(workOutBills(data, tenant).map((worked) => worked.electricity.vat)).toEqual([50, 0]);
  });

  it('never change a paid bill, even when corrected', () => {
    const data = rentData([]);
    const paidRates = ratesIn(data, tenant, '2083-07');
    const paid = bill('2083-07', 200, { received: 11_550, paidRates });
    const corrected = [...data.rates, newRate('electricity', '2083-07', 99)];
    expect(only(rentData([paid], { rates: corrected })).due).toBe(11_550);
    expect(only(rentData([bill('2083-07', 200)], { rates: corrected })).due).toBeGreaterThan(
      12_000,
    );
  });
});

describe('advance', () => {
  // Each month here comes to 10,500, with no electricity or milk.
  const dues = (...received: (number | null)[]) => {
    const months = ['2083-07', '2083-08', '2083-12'];
    const bills = months.map((month, i) => bill(month, 100, { received: received[i] ?? null }));
    return workOutBills(rentData(bills), tenant).map((worked) => worked.due);
  };

  it('comes off the next bill once, and what is missing is added', () => {
    expect(dues(10_600, 10_400)).toEqual([10_500, 10_400, 10_500]);
    expect(dues(10_000, 11_000)).toEqual([10_500, 11_000, 10_500]);
  });

  it('carries on when it is more than a whole bill', () => {
    expect(dues(31_500, 0)).toEqual([10_500, -10_500, 0]);
  });

  it('waits past a bill that is not paid yet', () => {
    expect(dues(10_600, null)).toEqual([10_500, 10_400, 10_400]);
  });
});

describe('the note', () => {
  it('reads like the one typed by hand', () => {
    const data = rentData([bill('2083-07', 150)], { tenants: [{ ...tenant, startAdvance: 15 }] });
    const worked = findWorkedBill(data, data.tenants[0], '2083-07')!;
    expect(noteText(writeNote(worked))).toBe(
      [
        'Kartik',
        '',
        'भाडा - 10,000',
        'मोटर + फोहोर + सरसफाई - 500',
        'बत्ती (150 - 100) - (50 * 10) = 500 + 5%(25) = 525',
        'दुध - (0 * 100) = 0',
        'Advance - 15',
        '',
        'जम्मा - 11,010',
      ].join('\n'),
    );
  });

  it('leaves VAT out once it is zero', () => {
    const worked = only(rentData([bill('2083-09', 150)]));
    expect(writeNote(worked).lines).toContain('बत्ती (150 - 100) - (50 * 10) = 500');
  });
});

describe('readings', () => {
  const data = rentData([bill('2083-07', 150), bill('2083-09', 250)]);

  it('must fit between the months on either side', () => {
    expect(readingsAround(data, tenant, '2083-08')).toEqual({ before: 150, after: 250 });
    expect(readingsAround(data, tenant, '2083-07')).toEqual({ before: 100, after: 250 });
    expect(readingsAround(data, tenant, '2083-10')).toEqual({ before: 250, after: null });
  });

  it('are questioned when units are zero or far above usual', () => {
    expect(unusualUnits(data, tenant, '2083-10', 0)).toMatch('Was the meter read');
    expect(unusualUnits(data, tenant, '2083-10', 400)).toMatch('usual 75');
    expect(unusualUnits(data, tenant, '2083-10', 80)).toBeNull();
  });
});

describe('a change of tenant', () => {
  const next = { ...tenant, id: 'bina', firstMonth: '2083-09', firstIsHalf: true };

  it('shows both in a shared month', () => {
    const before = movedOut(tenant, '2083-09', true);
    const data = rentData([], { tenants: [before, next] });
    expect(tenantsIn(data, '2083-08')).toEqual([before]);
    expect(tenantsIn(data, '2083-09')).toEqual([before, next]);
    expect(tenantsIn(data, '2083-10')).toEqual([next]);
  });

  it('ends the month before when the next one starts on the first', () => {
    expect(movedOut(tenant, '2084-01', false).lastMonth).toBe('2083-12');
  });
});

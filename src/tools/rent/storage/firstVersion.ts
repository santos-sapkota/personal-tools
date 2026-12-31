import { STARTING_CHARGES, STARTING_TYPES } from '../model/choices';
import type { Bill, Charge, Floor, Prices, Rate, Tenant } from '../model/types';
import type { RentItem, RentValue } from './items';

/*
 * The first version had a fixed list of charges: milk was a yes or no for each tenant, and solar
 * had its months on each floor. This turns those records into charges with types.
 *
 * Two devices may convert the same records separately, so the result depends only on the records,
 * and each item keeps the time it was last changed. Syncing then sees them as the same.
 */

type OldRates = Record<'rent' | 'extra' | 'electricity' | 'vat' | 'milk' | 'solar', number>;
type OldFloor = Floor & { solarMonths: number[] };
type OldTenant = Omit<Tenant, 'chargeIds'> & { takesMilk: boolean };
type OldRate = Omit<Rate, 'chargeId' | 'type'> & { kind: string };
type OldBill = Omit<Bill, 'quantities' | 'atNewPrice' | 'paidPrices'> & {
  milkQuantity: number;
  milkAtNewPrice: { quantity: number; rate: number } | null;
  paidRates: OldRates | null;
};

/** Older than any real change, so that an edited charge always wins over this starting one. */
const BEFORE_ANY_CHANGE = 1;

const isOld = ({ value }: RentItem) =>
  value !== null &&
  ('solarMonths' in value || 'takesMilk' in value || 'kind' in value || 'milkQuantity' in value);

/** Gives the same map back when there is nothing to convert. */
export function upgradeItems(items: Map<string, RentItem>): Map<string, RentItem> {
  if (![...items.values()].some(isOld)) return items;

  const find = <Value>(key: string) => items.get(key)?.value as Value | null | undefined;
  const solarMonthsOf = (tenant?: { floorId: string } | null) =>
    (tenant && find<OldFloor>(`floor:${tenant.floorId}`)?.solarMonths) || [];

  function upgrade(value: RentValue): RentValue {
    if ('solarMonths' in value) {
      const { solarMonths: _, ...floor } = value as OldFloor;
      return floor;
    }
    if ('takesMilk' in value) {
      const { takesMilk, ...tenant } = value as unknown as OldTenant;
      const chargeIds = ['extra', 'electricity', 'vat'];
      if (solarMonthsOf(tenant).length) chargeIds.push('solar');
      if (takesMilk) chargeIds.push('milk');
      return { ...tenant, chargeIds };
    }
    if ('kind' in value) {
      const { kind, ...rate } = value as unknown as OldRate;
      return { ...rate, chargeId: kind, type: STARTING_TYPES[kind] ?? 'monthly' };
    }
    if ('milkQuantity' in value) {
      const { milkQuantity, milkAtNewPrice, paidRates, ...bill } = value as unknown as OldBill;
      const tenant = find<OldTenant>(`tenant:${bill.tenantId}`);
      const hasSolar = solarMonthsOf(tenant).includes(Number(bill.month.slice(5)));
      return {
        ...bill,
        quantities: tenant?.takesMilk ? { milk: milkQuantity } : {},
        atNewPrice: milkAtNewPrice ? { milk: milkAtNewPrice } : {},
        paidPrices: paidRates && upgradePrices(paidRates, hasSolar, tenant?.takesMilk ?? false),
      };
    }
    return value;
  }

  const upgraded = new Map<string, RentItem>();
  for (const [key, item] of items) {
    upgraded.set(key, { ...item, value: item.value && upgrade(item.value) });
  }
  for (const charge of startingCharges(items)) {
    const key = `charge:${charge.id}`;
    if (!upgraded.has(key)) {
      upgraded.set(key, { key, value: charge, changedAt: BEFORE_ANY_CHANGE });
    }
  }
  return upgraded;
}

/** Solar keeps the months that any floor had. */
function startingCharges(items: Map<string, RentItem>): Charge[] {
  const solarMonths = [...items.values()].flatMap(({ value }) =>
    value && 'solarMonths' in value ? (value as OldFloor).solarMonths : [],
  );
  const months = [...new Set(solarMonths)].sort((a, b) => a - b);
  return STARTING_CHARGES.map((charge) => (charge.id === 'solar' ? { ...charge, months } : charge));
}

const upgradePrices = (rates: OldRates, hasSolar: boolean, takesMilk: boolean): Prices => ({
  rent: rates.rent,
  charges: STARTING_CHARGES.filter(
    ({ id }) => (id !== 'solar' || hasSolar) && (id !== 'milk' || takesMilk),
  ).map(({ id, noteName }) => ({
    chargeId: id,
    noteName,
    type: STARTING_TYPES[id],
    amount: rates[id as keyof OldRates],
  })),
});

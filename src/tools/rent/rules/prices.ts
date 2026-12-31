import { nepaliMonthNumber, type NepaliMonth } from '../../../shared/nepaliDates';
import { ELECTRICITY, RENT } from '../model/choices';
import type { Charge, Prices, Rate, RentData, Tenant } from '../model/types';

/** The newest rate that had started by a month. Undefined if none had. */
export const rateIn = (
  data: RentData,
  chargeId: string,
  month: NepaliMonth,
  tenantId: string | null = null,
): Rate | undefined =>
  data.rates
    .filter(
      (rate) => rate.chargeId === chargeId && rate.tenantId === tenantId && rate.from <= month,
    )
    .at(-1);

export const rentIn = (data: RentData, tenant: Tenant, month: NepaliMonth): number =>
  rateIn(data, RENT, month, tenant.id)?.amount ?? 0;

const NO_RATE_YET = { type: 'unit', amount: 0 } as const;

const isChargedIn = (charge: Charge, month: NepaliMonth) =>
  !charge.months.length || charge.months.includes(nepaliMonthNumber(month));

/**
 * Everything a tenant pays for in a month. Charges without a rate yet are left out, except
 * electricity, so that its meter is read from the start.
 */
export function pricesIn(data: RentData, tenant: Tenant, month: NepaliMonth): Prices {
  return {
    rent: rentIn(data, tenant, month),
    charges: data.charges
      .filter((charge) => tenant.chargeIds.includes(charge.id) && isChargedIn(charge, month))
      .flatMap(({ id, noteName }) => {
        const rate = rateIn(data, id, month) ?? (id === ELECTRICITY ? NO_RATE_YET : null);
        return rate ? [{ chargeId: id, noteName, type: rate.type, amount: rate.amount }] : [];
      }),
  };
}

/** Whether a tenant's meter has to be read to work out a month. */
export const needsReading = (prices: Prices): boolean =>
  prices.charges.some((price) => price.type === 'unit');

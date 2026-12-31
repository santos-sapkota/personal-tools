import type { NepaliMonth } from '../../../shared/nepaliDates';
import { round2, sum } from '../../../shared/numbers';
import { ELECTRICITY } from '../model/choices';
import type { Bill, ChargeType, Prices, RentData, Tenant } from '../model/types';
import { pricesIn } from './prices';

/** One charge on a bill. */
export interface ChargeLine {
  chargeId: string;
  noteName: string;
  type: ChargeType;
  /** How many at which price. Two when the price changed during the month. */
  parts: { count: number; rate: number; amount: number }[];
  /** Added on top, such as VAT. Only electricity has these. */
  percents: { percent: number; amount: number }[];
  total: number;
}

/** A bill with everything worked out. All amounts are whole rupees. */
export interface WorkedBill {
  bill: Bill;
  rent: number;
  isHalfMonth: boolean;
  meter: { previousReading: number; reading: number; units: number };
  lines: ChargeLine[];
  /** This month's rent and charges. */
  charges: number;
  /** Paid too much before. Negative when they still owed some. */
  advance: number;
  /** What to ask for: the charges less the advance. */
  due: number;
  /** What passes to the next bill, once this one is paid. */
  leftOver: number;
}

/** Drops the paisa, always in the tenant's favour. */
const wholeRupees = (amount: number) => Math.floor(round2(amount));

/**
 * Works out all of a tenant's bills, oldest first. Each one starts from the meter reading and the
 * advance that the one before it left.
 */
export function workOutBills(data: RentData, tenant: Tenant): WorkedBill[] {
  let previousReading = tenant.startReading;
  let advance = tenant.startAdvance;

  return data.bills
    .filter((bill) => bill.tenantId === tenant.id)
    .map((bill) => {
      const worked = workOutBill(data, tenant, bill, previousReading, advance);
      previousReading = bill.reading;
      // The advance waits until the bill that uses it has been paid.
      if (bill.received !== null) advance = worked.leftOver;
      return worked;
    });
}

function workOutBill(
  data: RentData,
  tenant: Tenant,
  bill: Bill,
  previousReading: number,
  advance: number,
): WorkedBill {
  const prices = bill.paidPrices ?? pricesIn(data, tenant, bill.month);
  const isHalfMonth =
    (tenant.firstIsHalf && bill.month === tenant.firstMonth) ||
    (tenant.lastIsHalf && bill.month === tenant.lastMonth);
  const forTheMonth = (amount: number) => wholeRupees(isHalfMonth ? amount / 2 : amount);

  const units = round2(bill.reading - previousReading);
  const rent = forTheMonth(prices.rent);
  const lines = prices.charges
    .filter((price) => price.type !== 'percent')
    .map((price) => chargeLine(price, prices, bill, units, forTheMonth));

  const charges = rent + sum(lines.map((line) => line.total));
  const due = round2(charges - advance);
  return {
    bill,
    rent,
    isHalfMonth,
    meter: { previousReading, reading: bill.reading, units },
    lines,
    charges,
    advance,
    due,
    leftOver: bill.received === null ? 0 : round2(bill.received - due),
  };
}

function chargeLine(
  { chargeId, noteName, type, amount: rate }: Prices['charges'][number],
  prices: Prices,
  bill: Bill,
  units: number,
  forTheMonth: (amount: number) => number,
): ChargeLine {
  const part = (count: number, price: number) => ({
    count,
    rate: price,
    amount: wholeRupees(count * price),
  });

  const parts: ChargeLine['parts'] = [];
  if (type === 'monthly') parts.push({ count: 1, rate, amount: forTheMonth(rate) });
  if (type === 'unit') parts.push(part(units, rate));
  if (type === 'quantity') {
    parts.push(part(bill.quantities[chargeId] ?? 0, rate));
    const atNewPrice = bill.atNewPrice[chargeId];
    if (atNewPrice) parts.push(part(atNewPrice.quantity, atNewPrice.rate));
  }

  const amount = sum(parts.map((one) => one.amount));
  const percents =
    chargeId === ELECTRICITY
      ? prices.charges
          .filter((price) => price.type === 'percent')
          .map(({ amount: percent }) => ({
            percent,
            amount: wholeRupees((amount * percent) / 100),
          }))
      : [];
  const total = amount + sum(percents.map((one) => one.amount));
  return { chargeId, noteName, type, parts, percents, total };
}

/** The same records with one bill added or changed, to see what it would come to. */
export function withBill(data: RentData, bill: Bill): RentData {
  const others = data.bills.filter((other) => other.id !== bill.id);
  const bills = [...others, bill].sort((a, b) => a.month.localeCompare(b.month));
  return { ...data, bills };
}

export function findWorkedBill(
  data: RentData,
  tenant: Tenant,
  month: NepaliMonth,
): WorkedBill | undefined {
  return workOutBills(data, tenant).find((worked) => worked.bill.month === month);
}

/** Whether a charge is on any bill. Then it can't be deleted, only no longer charged. */
export const isOnAnyBill = (data: RentData, chargeId: string): boolean =>
  data.tenants.some((tenant) =>
    data.bills
      .filter((bill) => bill.tenantId === tenant.id)
      .some((bill) =>
        (bill.paidPrices ?? pricesIn(data, tenant, bill.month)).charges.some(
          (price) => price.chargeId === chargeId,
        ),
      ),
  );

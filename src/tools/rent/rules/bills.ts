import { round2 } from '../../../shared/numbers';
import { nepaliMonthNumber, type NepaliMonth } from '../../../shared/nepaliDates';
import type { Bill, RateKind, RatesInUse, RentData, Tenant } from '../model/types';

/** A bill with everything worked out. All amounts are whole rupees. */
export interface WorkedBill {
  bill: Bill;
  rent: number;
  extra: number;
  isHalfMonth: boolean;
  electricity: {
    previousReading: number;
    reading: number;
    units: number;
    rate: number;
    /** Before VAT. */
    amount: number;
    vatPercent: number;
    vat: number;
  };
  /** One line for each price, or none when they don't take milk. */
  milk: { quantity: number; rate: number; amount: number }[];
  /** Null in months without solar. */
  solar: number | null;
  /** This month's charges. */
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

/** The price of one thing in a month: the newest rate that had started by then, or zero. */
export function rateIn(
  data: RentData,
  kind: RateKind,
  month: NepaliMonth,
  tenantId: string | null = null,
): number {
  const started = data.rates.filter(
    (rate) => rate.kind === kind && rate.tenantId === tenantId && rate.from <= month,
  );
  return started.at(-1)?.amount ?? 0;
}

export const ratesIn = (data: RentData, tenant: Tenant, month: NepaliMonth): RatesInUse => ({
  rent: rateIn(data, 'rent', month, tenant.id),
  extra: rateIn(data, 'extra', month),
  electricity: rateIn(data, 'electricity', month),
  vat: rateIn(data, 'vat', month),
  milk: rateIn(data, 'milk', month),
  solar: rateIn(data, 'solar', month),
});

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
  const rates = bill.paidRates ?? ratesIn(data, tenant, bill.month);
  const floor = data.floors.find((floor) => floor.id === tenant.floorId);
  const isHalfMonth =
    (tenant.firstIsHalf && bill.month === tenant.firstMonth) ||
    (tenant.lastIsHalf && bill.month === tenant.lastMonth);
  const forTheMonth = (amount: number) => wholeRupees(isHalfMonth ? amount / 2 : amount);

  const units = round2(bill.reading - previousReading);
  const electricity = wholeRupees(units * rates.electricity);
  const vat = wholeRupees((electricity * rates.vat) / 100);

  const milk: WorkedBill['milk'] = [];
  if (tenant.takesMilk) {
    milk.push(milkLine(bill.milkQuantity, rates.milk));
    const { milkAtNewPrice } = bill;
    if (milkAtNewPrice) milk.push(milkLine(milkAtNewPrice.quantity, milkAtNewPrice.rate));
  }

  const hasSolar = floor?.solarMonths.includes(nepaliMonthNumber(bill.month));
  const solar = hasSolar ? forTheMonth(rates.solar) : null;
  const rent = forTheMonth(rates.rent);
  const extra = forTheMonth(rates.extra);
  const milkTotal = milk.reduce((total, line) => total + line.amount, 0);
  const charges = rent + extra + electricity + vat + milkTotal + (solar ?? 0);
  const due = round2(charges - advance);

  return {
    bill,
    rent,
    extra,
    isHalfMonth,
    electricity: {
      previousReading,
      reading: bill.reading,
      units,
      rate: rates.electricity,
      amount: electricity,
      vatPercent: rates.vat,
      vat,
    },
    milk,
    solar,
    charges,
    advance,
    due,
    leftOver: bill.received === null ? 0 : round2(bill.received - due),
  };
}

const milkLine = (quantity: number, rate: number) => ({
  quantity,
  rate,
  amount: wholeRupees(quantity * rate),
});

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

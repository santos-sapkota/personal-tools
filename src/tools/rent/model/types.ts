import type { NepaliMonth } from '../../../shared/nepaliDates';

export interface Floor {
  id: string;
  name: string;
  order: number;
}

/** Someone renting a floor. A new tenant starts afresh, with their own rent and advance. */
export interface Tenant {
  id: string;
  floorId: string;
  /** May be empty. */
  name: string;
  /** What they pay besides rent. Someone who moved out keeps theirs, for their last bill. */
  chargeIds: string[];
  firstMonth: NepaliMonth;
  /** They moved in mid-month, so rent and charges are halved in the first month. */
  firstIsHalf: boolean;
  /** Null while they still live here. */
  lastMonth: NepaliMonth | null;
  lastIsHalf: boolean;
  /** The meter when they moved in. */
  startReading: number;
  /** Money already paid towards their first bill here. Negative when they owed some. */
  startAdvance: number;
}

/**
 * How a charge is worked out:
 *   monthly   the same each month
 *   unit      for each electricity unit
 *   quantity  for each one, such as each packet of milk. The quantity is typed every month.
 *   percent   a percentage of the electricity charge
 */
export type ChargeType = 'monthly' | 'unit' | 'quantity' | 'percent';

/** Something tenants pay besides rent. What it costs, and its type, are in its rates. */
export interface Charge {
  id: string;
  name: string;
  /** What the tenant's note calls it. */
  noteName: string;
  /** Months it is charged in, from 1 for Baisakh to 12 for Chaitra. Empty for every month. */
  months: number[];
  /** The quantity starts at the number of days in the month. */
  isDaily: boolean;
  order: number;
}

/** What something costs, and how, from a month onwards, until a later rate takes over. */
export interface Rate {
  id: string;
  /** A charge's id, or "rent". */
  chargeId: string;
  /** Set only for rent. Other rates are the same for every floor. */
  tenantId: string | null;
  from: NepaliMonth;
  type: ChargeType;
  /** Rupees, or a percentage when the type is "percent". */
  amount: number;
}

/** Everything a tenant pays for in one month, and at what price. */
export interface Prices {
  rent: number;
  charges: { chargeId: string; noteName: string; type: ChargeType; amount: number }[];
}

/** What is typed in for one tenant and month. Everything else is worked out. */
export interface Bill {
  id: string;
  tenantId: string;
  month: NepaliMonth;
  /** The meter at the end of the month. */
  reading: number;
  /** By charge id, for charges with a quantity. */
  quantities: Record<string, number>;
  /** More of the same at another price, when the price changed during the month. */
  atNewPrice: Record<string, { quantity: number; rate: number }>;
  sharedAt: number | null;
  /** Null until they have paid. */
  received: number | null;
  /** The prices when it was paid. A paid bill stays as it was, even if a rate is corrected. */
  paidPrices: Prices | null;
}

/** Everything the rent tool knows. */
export interface RentData {
  floors: Floor[];
  /** From first to last to move in. */
  tenants: Tenant[];
  /** In the order the note lists them. */
  charges: Charge[];
  /** From oldest to newest. */
  rates: Rate[];
  /** From oldest to newest. */
  bills: Bill[];
}

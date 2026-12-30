import type { NepaliMonth } from '../../../shared/nepaliDates';

export interface Floor {
  id: string;
  name: string;
  /** Months that have a solar charge, from 1 for Baisakh to 12 for Chaitra. Empty for none. */
  solarMonths: number[];
  order: number;
}

/** Someone renting a floor. A new tenant starts afresh, with their own rent and advance. */
export interface Tenant {
  id: string;
  floorId: string;
  /** May be empty. */
  name: string;
  takesMilk: boolean;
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

/** "extra" is trash, cleaning and motor. "vat" is a percentage; the others are rupees. */
export type RateKind = 'rent' | 'extra' | 'electricity' | 'vat' | 'milk' | 'solar';

/** What something costs from a month onwards, until a later rate takes over. */
export interface Rate {
  id: string;
  kind: RateKind;
  /** Set only for rent. Other rates are the same for every floor. */
  tenantId: string | null;
  from: NepaliMonth;
  amount: number;
}

export type RatesInUse = Record<RateKind, number>;

/** What is typed in for one tenant and month. Everything else is worked out. */
export interface Bill {
  id: string;
  tenantId: string;
  month: NepaliMonth;
  /** The meter at the end of the month. */
  reading: number;
  milkQuantity: number;
  /** Milk bought at another price, when the price changed during the month. */
  milkAtNewPrice: { quantity: number; rate: number } | null;
  sharedAt: number | null;
  /** Null until they have paid. */
  received: number | null;
  /** The rates when it was paid. A paid bill stays as it was, even if a rate is corrected. */
  paidRates: RatesInUse | null;
}

/** Everything the rent tool knows. */
export interface RentData {
  floors: Floor[];
  /** From first to last to move in. */
  tenants: Tenant[];
  /** From oldest to newest. */
  rates: Rate[];
  /** From oldest to newest. */
  bills: Bill[];
}

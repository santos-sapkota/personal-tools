import type { Charge, ChargeType } from './types';

/** Rent has rates too, but it belongs to one tenant and is always monthly. */
export const RENT = 'rent';
/** The charge that uses the meter. Percentages, such as VAT, are worked out from it. */
export const ELECTRICITY = 'electricity';

export const TYPE_NAMES: Record<ChargeType, string> = {
  monthly: 'Fixed each month',
  unit: 'For each electricity unit',
  quantity: 'For each one, by quantity',
  percent: 'Percent of electricity',
};

/** What every house starts with. More can be added under Rates. */
export const STARTING_CHARGES: Charge[] = [
  { id: 'extra', name: 'Trash, cleaning and motor', noteName: 'मोटर + फोहोर + सरसफाई' },
  { id: ELECTRICITY, name: 'Electricity', noteName: 'बत्ती' },
  { id: 'vat', name: 'VAT on electricity', noteName: 'भ्याट' },
  { id: 'solar', name: 'Solar', noteName: 'सोलार' },
  { id: 'milk', name: 'Milk', noteName: 'दुध' },
].map((charge, order) => ({ ...charge, months: [], isDaily: charge.id === 'milk', order }));

/** The type a starting charge has until it is changed. */
export const STARTING_TYPES: Record<string, ChargeType> = {
  extra: 'monthly',
  [ELECTRICITY]: 'unit',
  vat: 'percent',
  solar: 'monthly',
  milk: 'quantity',
};

/** The words of the note that tenants receive. Each charge brings its own. */
export const NOTE_WORDS = {
  rent: 'भाडा',
  halfMonth: 'आधा महिना',
  advance: 'Advance',
  owedBefore: 'अघिल्लो बाँकी',
  total: 'जम्मा',
};

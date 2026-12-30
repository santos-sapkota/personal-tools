import type { RateKind } from './types';

export const RATE_NAMES: Record<RateKind, string> = {
  rent: 'Rent',
  extra: 'Trash, cleaning and motor',
  electricity: 'Electricity, for each unit',
  vat: 'VAT on electricity',
  milk: 'Milk',
  solar: 'Solar',
};

/** Rates that are the same for every floor. */
export const SHARED_RATES = ['electricity', 'vat', 'milk', 'extra', 'solar'] as const;

/** The words of the note that tenants receive. */
export const NOTE_WORDS = {
  rent: 'भाडा',
  extra: 'मोटर + फोहोर + सरसफाई',
  electricity: 'बत्ती',
  milk: 'दुध',
  solar: 'सोलार',
  halfMonth: 'आधा महिना',
  advance: 'Advance',
  owedBefore: 'अघिल्लो बाँकी',
  total: 'जम्मा',
};

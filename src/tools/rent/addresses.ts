import type { NepaliMonth } from '../../shared/nepaliDates';

/** The address of each rent screen. */
export const ADDRESS = {
  month: '#/rent/month',
  floors: '#/rent/floors',
  rates: '#/rent/rates',
  settings: '#/rent/settings',
} as const;

export const monthAddress = (month: NepaliMonth) => `${ADDRESS.month}/${month}`;
export const billAddress = (tenantId: string, month: NepaliMonth) =>
  `${monthAddress(month)}/${tenantId}`;
export const floorAddress = (floorId: string) => `${ADDRESS.floors}/${floorId}`;

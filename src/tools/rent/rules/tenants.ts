import { addNepaliMonths, type NepaliMonth } from '../../../shared/nepaliDates';
import type { RentData, Tenant } from '../model/types';

/** Who lived in the house during a month, floor by floor. Both, if one moved out for another. */
export function tenantsIn(data: RentData, month: NepaliMonth): Tenant[] {
  return data.floors.flatMap((floor) =>
    data.tenants.filter(
      (tenant) =>
        tenant.floorId === floor.id &&
        tenant.firstMonth <= month &&
        (tenant.lastMonth === null || tenant.lastMonth >= month),
    ),
  );
}

/** Who lives on a floor now, or lived there last. */
export const newestTenant = (data: RentData, floorId: string): Tenant | undefined =>
  data.tenants.filter((tenant) => tenant.floorId === floorId).at(-1);

/** Ends a tenancy when the next tenant moves in. Mid-month, they each get half of that month. */
export const movedOut = (tenant: Tenant, nextFirst: NepaliMonth, isHalf: boolean): Tenant => ({
  ...tenant,
  lastMonth: isHalf ? nextFirst : addNepaliMonths(nextFirst, -1),
  lastIsHalf: isHalf,
});

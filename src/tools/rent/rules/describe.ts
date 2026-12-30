import type { RentData, Tenant } from '../model/types';
import type { WorkedBill } from './bills';

export const floorName = (data: RentData, tenant: Tenant): string =>
  data.floors.find((floor) => floor.id === tenant.floorId)?.name ?? '';

export function statusOf({ bill }: WorkedBill): string {
  if (bill.received !== null) return 'Paid';
  return bill.sharedAt ? 'Shared' : 'Ready to share';
}

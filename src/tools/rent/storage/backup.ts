import { NewerFileError } from '../../../shared/sync/driveSync';
import { TYPE_NAMES } from '../model/choices';
import { upgradeItems } from './firstVersion';
import { toRentData, type RentItem } from './items';

const APP = 'rent-manager';
const VERSION = 2;

export interface Backup {
  items: Map<string, RentItem>;
  savedAt: Date | null;
  /** Only in the file used for syncing. */
  recordsId?: string;
  isExample?: boolean;
}

type SyncDetails = Pick<Backup, 'recordsId' | 'isExample'>;

export const writeBackup = (items: Iterable<RentItem>, details: SyncDetails = {}): string =>
  JSON.stringify({
    app: APP,
    version: VERSION,
    savedAt: new Date().toISOString(),
    ...details,
    items: [...items],
  });

/** Reads a backup as plain data. If any part looks wrong, the whole file is refused. */
export function readBackup(text: string): Backup {
  try {
    const file = JSON.parse(text);
    if (file.app !== APP || !(file.version >= 1)) throw new Error('Not a backup');
    if (file.version > VERSION) throw new NewerFileError();
    const read = (file.items as RentItem[]).map((item) => [item.key, item] as const);
    const items = [...upgradeItems(new Map(read)).values()];
    if (!items.every(isItem) || !linksAreComplete(items)) throw new Error('Damaged backup');
    const savedAt = new Date(file.savedAt);
    return {
      items: new Map(items.map((item) => [item.key, item])),
      savedAt: Number.isNaN(savedAt.getTime()) ? null : savedAt,
      recordsId: isText(file.recordsId) && file.recordsId ? file.recordsId : undefined,
      isExample: file.isExample === true,
    };
  } catch (problem) {
    if (problem instanceof NewerFileError) throw problem;
    throw new Error('That isn’t a complete Rent manager backup, so nothing was changed.');
  }
}

/* ----- Checks for each part of the file ----- */

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number => Number.isFinite(value);
const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 300;
const isYesOrNo = (value: unknown) => typeof value === 'boolean';
const isMonth = (value: unknown) => isText(value) && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
const isNullOr = (value: unknown, check: (value: unknown) => boolean) =>
  value === null || check(value);

const isListOf = (value: unknown, check: (item: unknown) => boolean) =>
  Array.isArray(value) && value.every(check);
const isRecordOf = (value: unknown, check: (item: unknown) => boolean) =>
  isObject(value) && Object.values(value).every(check);
const isType = (value: unknown) => Object.hasOwn(TYPE_NAMES, String(value));

const CHECKS: Record<string, (value: Fields) => boolean> = {
  floor: (floor) => isText(floor.name) && isNumber(floor.order),
  tenant: (tenant) =>
    isText(tenant.floorId) &&
    isText(tenant.name) &&
    isListOf(tenant.chargeIds, isText) &&
    isMonth(tenant.firstMonth) &&
    isYesOrNo(tenant.firstIsHalf) &&
    isNullOr(tenant.lastMonth, isMonth) &&
    isYesOrNo(tenant.lastIsHalf) &&
    isNumber(tenant.startReading) &&
    isNumber(tenant.startAdvance),
  charge: (charge) =>
    isText(charge.name) &&
    isText(charge.noteName) &&
    isListOf(charge.months, isNumber) &&
    isYesOrNo(charge.isDaily) &&
    isNumber(charge.order),
  rate: (rate) =>
    isText(rate.chargeId) &&
    isType(rate.type) &&
    isNullOr(rate.tenantId, isText) &&
    isMonth(rate.from) &&
    isNumber(rate.amount),
  bill: (bill) =>
    isText(bill.tenantId) &&
    isMonth(bill.month) &&
    isNumber(bill.reading) &&
    isRecordOf(bill.quantities, isNumber) &&
    isRecordOf(
      bill.atNewPrice,
      (more) => isObject(more) && isNumber(more.quantity) && isNumber(more.rate),
    ) &&
    isNullOr(bill.sharedAt, isNumber) &&
    isNullOr(bill.received, isNumber) &&
    isNullOr(bill.paidPrices, isPrices),
};

const isPrices = (prices: unknown) =>
  isObject(prices) &&
  isNumber(prices.rent) &&
  isListOf(
    prices.charges,
    (price) =>
      isObject(price) &&
      isText(price.chargeId) &&
      isText(price.noteName) &&
      isType(price.type) &&
      isNumber(price.amount),
  );

function isItem(item: RentItem): boolean {
  if (!isObject(item) || !isText(item.key) || !isNumber(item.changedAt)) return false;
  const [, type, id] = item.key.match(/^(floor|tenant|charge|rate|bill):([\w-]{1,80})$/) ?? [];
  if (!type) return false;
  const value: unknown = item.value;
  return value === null || (isObject(value) && value.id === id && CHECKS[type](value));
}

/** Every tenant needs their floor, and every bill and rent its tenant. */
function linksAreComplete(items: RentItem[]): boolean {
  const { floors, tenants, rates, bills } = toRentData(items);
  const floorIds = new Set(floors.map((floor) => floor.id));
  const tenantIds = new Set(tenants.map((tenant) => tenant.id));
  return (
    tenants.every((tenant) => floorIds.has(tenant.floorId)) &&
    bills.every((bill) => tenantIds.has(bill.tenantId)) &&
    rates.every((rate) => rate.tenantId === null || tenantIds.has(rate.tenantId))
  );
}

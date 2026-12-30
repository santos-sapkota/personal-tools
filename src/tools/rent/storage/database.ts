import { createItemDatabase } from '../../../shared/storage/itemDatabase';
import type { DeviceInfo, RentValue } from './items';

export const database = createItemDatabase<RentValue, DeviceInfo>('personal-tools-rent');

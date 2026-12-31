import { createItemDatabase } from '../../../shared/storage/itemDatabase';
import { upgradeItems } from './firstVersion';
import type { RentValue } from './items';

export const database = createItemDatabase<RentValue>('personal-tools-rent', upgradeItems);

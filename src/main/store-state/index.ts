import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const storeState = {
  sync: (changes: Partial<Types.StoreStateSnapshot>): void => {
    modules.default.syncStoreState(changes);
  },
  get: (): Types.StoreStateSnapshot | null => {
    return modules.default.getStoreState();
  },
  onUpdate: (callback: (changes: Partial<Types.StoreStateSnapshot>) => void): (() => void) => {
    return modules.default.listen('store-state', callback);
  },
};

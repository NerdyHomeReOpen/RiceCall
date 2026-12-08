import { ipcMain } from 'electron';

import type * as Types from '@/types';

import { broadcast } from '@/main/electron';

import { objectDiff } from '@/utils';

let cache: Types.StoreStateSnapshot | null = null;

export function registerStoreStateHandlers(): void {
  ipcMain.on('sync-store-state', (_, state: Types.StoreStateSnapshot) => {
    const diff = objectDiff(state, cache || {});
    if (Object.keys(diff).length === 0) return;
    broadcast('store-state', diff);
    cache = state;
  });

  ipcMain.on('get-store-state', (event) => {
    event.returnValue = cache;
  });
}

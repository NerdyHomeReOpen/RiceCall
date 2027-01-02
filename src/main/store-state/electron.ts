import { ipcMain } from 'electron';

import type * as Types from '@/types';

import { getOpenPopups } from '@/main/electron';

// Everything so far, for a window that opens later.
let cache: Types.StoreStateSnapshot | null = null;

export function registerStoreStateHandlers(): void {
  // The first one after the page has loaded has everything, and each one after it only what has changed.
  ipcMain.on('sync-store-state', (_, changes: Partial<Types.StoreStateSnapshot>) => {
    cache = { ...cache, ...changes } as Types.StoreStateSnapshot;
    for (const popup of getOpenPopups()) popup.webContents.send('store-state', changes);
  });

  ipcMain.on('get-store-state', (event) => {
    event.returnValue = cache;
  });
}

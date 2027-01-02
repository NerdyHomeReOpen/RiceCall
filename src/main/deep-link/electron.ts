import { ipcMain } from 'electron';

import { takeDeepLink } from '@/main/electron';

export function registerDeepLinkHandlers(): void {
  ipcMain.on('take-deep-link', (event) => {
    event.returnValue = takeDeepLink();
  });
}

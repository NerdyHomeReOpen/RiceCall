import { ipcMain } from 'electron';

import { broadcast, checkForUpdates, createPopup, showApp, store, takeDeepLink } from '@/main/electron';

export function registerAppHandlers(): void {
  ipcMain.on('hide-disclaimer-next-time', () => {
    store.set('isDisclaimerHidden', true);
  });

  ipcMain.on('show-app', () => {
    showApp();
  });

  ipcMain.on('take-deep-link', (event) => {
    event.returnValue = takeDeepLink();
  });

  ipcMain.on('server-select', (_, data: { serverDisplayId: string; serverId: string; sentAt: number }) => {
    broadcast('server-select', data);
  });

  ipcMain.on('check-for-updates', async () => {
    try {
      const result = await checkForUpdates(true);
      const hint = result ? { message: 'app-update-downloaded-in-background', parameter: { version: result.updateInfo.version } } : { message: 'system:is-latest-version' };
      createPopup('dialogInfo', 'dialogInfo', { ...hint, timestamp: Date.now() }, true);
    } catch {
      createPopup('dialogError', 'dialogError', { message: 'message:service-unavailable', parameter: {} }, true);
    }
  });
}

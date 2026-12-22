import { ipcMain } from 'electron';

import { t } from '@/i18n';

import { broadcast, checkForUpdates, createPopup, store } from '@/main/electron';

export function registerAppHandlers(): void {
  ipcMain.on('hide-disclaimer-next-time', () => {
    store.set('isDisclaimerHidden', true);
  });

  ipcMain.on('server-select', (_, data: { serverDisplayId: string; serverId: string; sentAt: number }) => {
    broadcast('server-select', data);
  });

  ipcMain.on('check-for-updates', async () => {
    try {
      const result = await checkForUpdates(true);
      const message = result ? t('app-update-downloaded-in-background', { version: result.updateInfo.version }) : t('system:is-latest-version');
      createPopup('dialogInfo', 'dialogInfo', { message, timestamp: Date.now() }, true);
    } catch {
      createPopup('dialogError', 'dialogError', { message: 'message:service-unavailable', parameter: {} }, true);
    }
  });
}

import { ipcMain } from 'electron';

import { t } from '@/i18n';

import { broadcast, checkForUpdates, createPopup, store } from '@/main/electron';

export function registerAppHandlers(): void {
  ipcMain.on('hide-disclaimer-next-time', () => {
    store.set('isDisclaimerHidden', true);
  });

  ipcMain.on('server-select', (_, data: { serverDisplayId: string; serverId: string; timestamp: number }) => {
    broadcast('server-select', data);
  });

  ipcMain.on('check-for-updates', async () => {
    const result = await checkForUpdates(true);

    if (result?.isUpdateAvailable) {
      createPopup('dialogInfo', 'dialogInfo', { message: t('app-update-downloaded-in-background', { version: result.updateInfo.version }), timestamp: Date.now() }, true);
    } else {
      createPopup('dialogInfo', 'dialogInfo', { message: t('is-latest-version'), timestamp: Date.now() }, true);
    }
  });
}

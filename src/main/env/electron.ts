import { ipcMain } from 'electron';

import { Env } from '@/utils/env';

import { broadcast, store } from '@/main/electron';

export function registerEnvHandlers(): void {
  ipcMain.on('change-environment', async (_, environment: 'prod' | 'dev') => {
    store.set('env', environment);
    await Env.load(environment);
    broadcast('env', environment);
  });

  ipcMain.on('get-env', (event) => {
    event.returnValue = Env.get();
  });
}

import { ipcMain } from 'electron';

import Env from '@/utils/env';

import { broadcast, store } from '@/main/electron';

export function registerEnvHandlers(): void {
  ipcMain.on('change-env', (_, enviroment: 'prod' | 'dev') => {
    store.set('env', enviroment);
    Env.load(enviroment);
    broadcast('env', enviroment);
  });

  ipcMain.on('get-env', (event) => {
    event.returnValue = Env.get();
  });
}

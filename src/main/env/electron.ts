import { ipcMain } from 'electron';

import { Env } from '@/utils/env';

import { loginToken } from '@/main/auth/electron';
import { dropLoginRequest } from '@/main/auth/login-request';
import { broadcast, store } from '@/main/electron';

export function registerEnvHandlers(): void {
  ipcMain.on('change-environment', async (_, environment: 'prod' | 'dev') => {
    // A login belongs to the server that gave it and is never sent to another one.
    if (environment !== store.get('env')) {
      loginToken.clear();
      dropLoginRequest();
    }

    store.set('env', environment);
    await Env.load(environment);
    broadcast('env', environment);
  });

  ipcMain.on('get-env', (event) => {
    event.returnValue = Env.get();
  });
}

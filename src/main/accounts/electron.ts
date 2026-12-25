import { ipcMain, safeStorage } from 'electron';

import type * as Types from '@/types';

import { store, broadcast, authWindow } from '@/main/electron';

import { createPasswordCipher } from './password-cipher';
import { convertAccounts, toAccountList, toSavedAccount } from './saved-accounts';

const passwordCipher = createPasswordCipher(process.platform, safeStorage);

function saveAccounts(accounts: Types.StoreType['accounts']): void {
  store.set('accounts', accounts);
  broadcast('accounts', toAccountList(accounts));
}

function getAccountPassword(account: string): string {
  const encryptedPassword = store.get('accounts')[account]?.encryptedPassword;
  return (encryptedPassword && passwordCipher.decrypt(encryptedPassword)) || '';
}

export function convertSavedPasswords(): void {
  convertAccounts(store, passwordCipher.encrypt);
}

export function registerAccountHandlers(): void {
  ipcMain.on('get-accounts', (event) => {
    event.returnValue = toAccountList(store.get('accounts'));
  });

  // The preload script is the same in every window, but only the login page fills in passwords.
  ipcMain.on('get-account-password', (event, account: string) => {
    event.returnValue = event.sender === authWindow?.webContents ? getAccountPassword(account) : '';
  });

  ipcMain.on('add-account', (_, account: string, data: Types.RememberedAccount & { password: string }) => {
    saveAccounts({ ...store.get('accounts'), [account]: toSavedAccount(data, passwordCipher.encrypt) });
  });

  ipcMain.on('delete-account', (_, account: string) => {
    const accounts = store.get('accounts');
    delete accounts[account];
    saveAccounts(accounts);
  });
}

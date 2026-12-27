import type * as Types from '@/types';

import { store, eventEmitter } from '@/main/web';

import { toAccountList } from './saved-accounts';

function saveAccounts(accounts: Types.StoreType['accounts']): void {
  store.set('accounts', accounts);
  eventEmitter.emit('accounts', toAccountList(accounts));
}

export function getAccounts(): Record<string, Types.RememberedAccount> {
  return toAccountList(store.get('accounts'));
}

// The web build leaves passwords to the browser's password manager.
export function getAccountPassword(): string {
  return '';
}

export function addAccount(account: string, { isAutoLoginEnabled, rememberAccount }: Types.RememberedAccount): void {
  saveAccounts({ ...store.get('accounts'), [account]: { isAutoLoginEnabled, rememberAccount } });
}

export function deleteAccount(account: string): void {
  const accounts = { ...store.get('accounts') };
  delete accounts[account];
  saveAccounts(accounts);
}

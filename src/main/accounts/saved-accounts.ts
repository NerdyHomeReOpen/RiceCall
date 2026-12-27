import type * as Types from '@/types';

import Logger from '@/utils/logger';

import type { PasswordCipher } from './password-cipher';

type SavedAccounts = Types.StoreType['accounts'];
type UnconvertedAccount = Types.SavedAccount & { password?: string };

type AccountStore = {
  get: (key: 'accounts') => SavedAccounts;
  set: (key: 'accounts', accounts: SavedAccounts) => void;
};

export function toAccountList(accounts: SavedAccounts): Record<string, Types.RememberedAccount> {
  return Object.fromEntries(Object.entries(accounts).map(([account, { isAutoLoginEnabled, rememberAccount }]) => [account, { isAutoLoginEnabled, rememberAccount }]));
}

export function toSavedAccount<T extends UnconvertedAccount>({ password, ...account }: T, encrypt: PasswordCipher['encrypt']): Omit<T, 'password'> & Types.SavedAccount {
  const encryptedPassword = password ? encrypt(password) : null;
  return encryptedPassword ? { ...account, encryptedPassword } : account;
}

// The desktop App saved the password as typed up to 0.5.0. The accounts are replaced in one write, so a failed one leaves them for the next start.
export function convertAccounts(store: AccountStore, encrypt: PasswordCipher['encrypt']): void {
  try {
    const accounts = Object.entries(store.get('accounts'));
    if (!accounts.some(([, account]) => 'password' in account)) return;
    store.set('accounts', Object.fromEntries(accounts.map(([account, data]) => [account, toSavedAccount(data, encrypt)])));
  } catch (e) {
    new Logger('ACCOUNTS').error(`Converting the saved accounts failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}

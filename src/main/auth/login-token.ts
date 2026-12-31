import type * as Types from '@/types';

type LoginStore = {
  get: <T extends 'token' | 'autoLoginToken' | 'accounts'>(key: T) => Types.StoreType[T];
  set: (key: 'token' | 'autoLoginToken', token: string) => void;
};

type TokenPlace = {
  read: () => string;
  write: (token: string) => void;
};

export type LoginToken = {
  get: () => string;
  start: (token: string, isAutoLoginEnabled: boolean) => void;
  renew: (token: string) => void;
  clear: () => void;
};

// The login that the App holds. Only the one of a user who chose to log in automatically is stored for the next time the App is opened. Every other one is in `passing`, which ends with the App or with the tab.
export function createLoginToken(getStore: () => LoginStore, passing: TokenPlace): LoginToken {
  const lasting: TokenPlace = {
    read: () => getStore().get('autoLoginToken'),
    write: (token) => {
      getStore().set('autoLoginToken', token);
      getStore().set('token', '');
    },
  };

  const start = (token: string, isAutoLoginEnabled: boolean): void => {
    lasting.write(isAutoLoginEnabled ? token : '');
    passing.write(isAutoLoginEnabled ? '' : token);
  };

  return {
    // In the web version the stored one can be of another tab, so the own one comes first.
    get: () => passing.read() || lasting.read(),
    start,
    renew: (token) => {
      if (passing.read()) passing.write(token);
      else if (lasting.read()) lasting.write(token);
    },
    clear: () => start('', false),
  };
}

// Older versions stored every login as `token`, whatever the user had chosen and without the account, which only the login page remembers.
export function convertStoredLogin(store: LoginStore, loginToken: LoginToken, lastAccount: string | null): void {
  const token = store.get('token');
  if (!token) return;
  const isAutoLoginEnabled = lastAccount !== null && !!store.get('accounts')[lastAccount]?.isAutoLoginEnabled;

  if (isAutoLoginEnabled) loginToken.start(token, true);
  else loginToken.clear();
}

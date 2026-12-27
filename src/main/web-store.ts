import type * as Types from '@/types';

import type { FailureDialog } from '@/utils/failure-message';
import Logger from '@/utils/logger';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function toStorageKey(key: keyof Types.StoreType): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

export class WebStore {
  private defaults: Types.StoreType;
  private storage: KeyValueStorage;

  constructor({ defaults, storage = localStorage }: { defaults: Types.StoreType; storage?: KeyValueStorage }) {
    this.defaults = defaults;
    this.storage = storage;
  }

  public get<T extends keyof Types.StoreType>(key: T): Types.StoreType[T] {
    const value = this.storage.getItem(toStorageKey(key));
    if (value === null) return this.defaults[key];
    if (value === 'undefined') return this.defaults[key];

    try {
      const parsed = JSON.parse(value);
      if (parsed === null && this.defaults[key] !== null) return this.defaults[key];
      return parsed as Types.StoreType[T];
    } catch {
      return value as unknown as Types.StoreType[T];
    }
  }

  public set(key: keyof Types.StoreType, value: Types.StoreType[keyof Types.StoreType]): void {
    this.storage.setItem(toStorageKey(key), JSON.stringify(value));
  }
}

const LOGIN_PAGE_DIALOG_KEY = 'login-page-dialog';

export type LoginPageDialogData = { type: 'dialogAlert' | 'dialogError'; data: FailureDialog };

function isLoginPageDialogData(value: unknown): value is LoginPageDialogData {
  const { type, data } = (value ?? {}) as Partial<LoginPageDialogData>;
  return (type === 'dialogAlert' || type === 'dialogError') && typeof data?.message === 'string' && typeof data.parameter === 'object';
}

// Only the error's name is logged, because the message of a JSON error quotes the dialog.
function logDialogError(action: string, error: unknown): void {
  new Logger('LOGIN_PAGE_DIALOG').error(`${action} failed: ${error instanceof Error ? error.name : 'Unknown error'}`);
}

// Loading the login page discards every popup, so a dialog opened on the way there is kept for the new page.
export class LoginPageDialog {
  public isLeaving = false;

  public keep(dialog: LoginPageDialogData, storage?: KeyValueStorage): void {
    try {
      // Reading sessionStorage throws when the browser blocks site data, so it is not a default parameter.
      (storage ?? sessionStorage).setItem(LOGIN_PAGE_DIALOG_KEY, JSON.stringify(dialog));
    } catch (e) {
      logDialogError('Keeping the dialog', e);
    }
  }

  public isKept(storage?: KeyValueStorage): boolean {
    try {
      return (storage ?? sessionStorage).getItem(LOGIN_PAGE_DIALOG_KEY) !== null;
    } catch (e) {
      logDialogError('Looking for the dialog', e);
      return false;
    }
  }

  // The page being left can still mount its popups, and would take the dialog with it.
  public take(storage?: KeyValueStorage): LoginPageDialogData | null {
    if (this.isLeaving) return null;

    try {
      const source = storage ?? sessionStorage;
      const value = source.getItem(LOGIN_PAGE_DIALOG_KEY);
      if (value === null) return null;
      source.removeItem(LOGIN_PAGE_DIALOG_KEY);
      const dialog: unknown = JSON.parse(value);
      if (!isLoginPageDialogData(dialog)) throw new TypeError('The stored value is not a dialog');
      return dialog;
    } catch (e) {
      logDialogError('Taking the dialog', e);
      return null;
    }
  }
}

export const loginPageDialog = new LoginPageDialog();

import type * as Types from '@/types';

import type { FailureDialog } from '@/utils/failure-message';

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

// Loading the login page discards every popup, so a dialog opened on the way there is kept for the new page.
export class LoginPageDialog {
  public isLeaving = false;

  // False on a page that stays: the caller opens the dialog there.
  public keep(dialog: LoginPageDialogData, storage: KeyValueStorage = sessionStorage): boolean {
    if (this.isLeaving) storage.setItem(LOGIN_PAGE_DIALOG_KEY, JSON.stringify(dialog));
    return this.isLeaving;
  }

  // The page being left can still mount its popups, and would take the dialog with it.
  public take(storage: KeyValueStorage = sessionStorage): LoginPageDialogData | null {
    const value = this.isLeaving ? null : storage.getItem(LOGIN_PAGE_DIALOG_KEY);
    if (value !== null) storage.removeItem(LOGIN_PAGE_DIALOG_KEY);
    return value === null ? null : (JSON.parse(value) as LoginPageDialogData);
  }
}

export const loginPageDialog = new LoginPageDialog();

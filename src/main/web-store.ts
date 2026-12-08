import type * as Types from '@/types';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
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

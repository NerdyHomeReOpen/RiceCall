import type * as Types from '@/types';

// The small windows of the web version are on the page of the main window and share its store.
export function syncStoreState(): void {
  return;
}

export function getStoreState(): Types.StoreStateSnapshot | null {
  return null;
}

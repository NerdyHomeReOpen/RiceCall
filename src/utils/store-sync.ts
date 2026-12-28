import type { UnknownAction } from '@reduxjs/toolkit';

import type { ApiResult } from '@/shared/http';

import type { AppDispatch } from '@/store';

import { createLoadGuard } from './load-guard';

export type StoreSync<Data> = {
  // Resolves to null when cancel() or a later load made the answer outdated; a failed read leaves the store as it is.
  load: (read: () => Promise<ApiResult<Data | null>>) => Promise<ApiResult<Data | null> | null>;
  // replay is what runs again on top of an answer that was on its way, where it differs from the update itself.
  update: (action: UnknownAction, replay?: UnknownAction) => void;
  cancel: () => void;
};

// Keeps one part of the store the same as Main Service: read as a whole, then changed by the updates of the socket.
export function createStoreSync<Data>(dispatch: AppDispatch, set: (data: Data) => UnknownAction): StoreSync<Data> {
  const guard = createLoadGuard<UnknownAction>();

  return {
    load: async (read) => {
      const loaded = await guard.load(read);
      if (!loaded) return null;
      const { result, updates } = loaded;
      if (result.ok && result.data) [set(result.data), ...updates].forEach((action) => dispatch(action));
      return result;
    },
    update: (action, replay = action) => {
      guard.record(replay);
      dispatch(action);
    },
    cancel: guard.cancel,
  };
}

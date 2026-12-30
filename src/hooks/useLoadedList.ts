import { useCallback, useEffect, useState } from 'react';

import type { ApiFailure, ApiResult } from '@/shared/http';

import { createLoadGuard } from '@/utils/load-guard';

type Change<Item> = (items: Item[]) => Item[];

export type LoadedList<Item> = {
  // null until the list is there, and when it could not be read.
  items: Item[] | null;
  // A change that arrives while the list is on its way is applied to the list as well, which may have it already.
  update: (change: Change<Item>) => void;
};

interface LoadedListOptions<Item> {
  isNeeded: boolean;
  // `read` and `onFailure` must keep their identity between renders, or the list is read again.
  read: () => Promise<ApiResult<Item[]>>;
  onFailure: (failure: ApiFailure) => void;
}

// A list that a window reads for itself once it has opened, because it can take long.
export function useLoadedList<Item>({ isNeeded, read, onFailure }: LoadedListOptions<Item>): LoadedList<Item> {
  const [items, setItems] = useState<Item[] | null>(null);
  const [guard] = useState(() => createLoadGuard<Change<Item>>());

  useEffect(() => {
    if (!isNeeded) return;

    void guard.load(read).then((loaded) => {
      if (!loaded) return;
      const { result, updates } = loaded;
      if (!result.ok) return onFailure(result.error);
      setItems(updates.reduce((list, change) => change(list), result.data));
    });

    return guard.cancel;
  }, [guard, isNeeded, read, onFailure]);

  const update = useCallback(
    (change: Change<Item>) => {
      guard.record(change);
      setItems((prev) => prev && change(prev));
    },
    [guard],
  );

  return { items, update };
}

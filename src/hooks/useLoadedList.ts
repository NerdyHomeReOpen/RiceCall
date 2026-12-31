import { useCallback, useEffect, useState } from 'react';

import type { ApiResult } from '@/shared/http';

import { createLoadGuard } from '@/utils/load-guard';
import Logger from '@/utils/logger';

type Change<Item> = (items: Item[]) => Item[];

export type LoadedList<Item> = {
  // null until the list is there, and when it could not be read.
  items: Item[] | null;
  // A change that arrives while the list is on its way is applied to the list as well, which may have it already.
  update: (change: Change<Item>) => void;
};

interface LoadedListOptions<Item> {
  isNeeded: boolean;
  // It must keep its identity between renders, or the list is read again.
  read: () => Promise<ApiResult<Item[]>>;
}

// A list that a window reads for itself once it has opened, because it can take long.
export function useLoadedList<Item>({ isNeeded, read }: LoadedListOptions<Item>): LoadedList<Item> {
  const [items, setItems] = useState<Item[] | null>(null);
  const [guard] = useState(() => createLoadGuard<Change<Item>>());

  useEffect(() => {
    if (!isNeeded) return;

    void guard.load(read).then((loaded) => {
      if (!loaded) return;
      const { result, updates } = loaded;

      if (result.ok) setItems(updates.reduce((list, change) => change(list), result.data));
      else new Logger('WINDOW').warn(`Reading a list failed: ${result.error.message}`);
    });

    return guard.cancel;
  }, [guard, isNeeded, read]);

  const update = useCallback(
    (change: Change<Item>) => {
      guard.record(change);
      setItems((prev) => prev && change(prev));
    },
    [guard],
  );

  return { items, update };
}

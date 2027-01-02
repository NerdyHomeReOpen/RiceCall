import { useMemo, useState } from 'react';

import { getNextSortDirection, sorterBy } from '@/utils/sorter';
import { isSearchMatch } from '@/utils/search';

interface SortedListOptions<T> {
  // null while the list is not there, which shows nothing.
  items: T[] | null;
  defaultSortField: string;
  getSortValue: (item: T, field: string) => unknown;
  // The names and texts of an item that a search looks through.
  getSearchTexts: (item: T) => (string | null | undefined)[];
}

export interface SortedList<T> {
  items: T[];
  query: string;
  sortField: string;
  sortDirection: 1 | -1;
  onQueryChange: (query: string) => void;
  onSort: (field: string) => void;
}

// What a list with a search box and sortable columns shows. `getSortValue` and `getSearchTexts` must keep their identity between renders.
export function useSortedList<T>({ items, defaultSortField, getSortValue, getSearchTexts }: SortedListOptions<T>): SortedList<T> {
  const [query, setQuery] = useState<string>('');
  const [sortField, setSortField] = useState<string>(defaultSortField);
  const [sortDirection, setSortDirection] = useState<1 | -1>(-1);

  const visibleItems = useMemo(() => {
    const filtered = (items ?? []).filter((item) => isSearchMatch(getSearchTexts(item), query));
    return filtered.sort(sorterBy((item: T) => getSortValue(item, sortField), sortDirection));
  }, [items, query, sortField, sortDirection, getSortValue, getSearchTexts]);

  const handleSort = (field: string) => {
    setSortField(field);
    setSortDirection((d) => getNextSortDirection(field === sortField, d));
  };

  return { items: visibleItems, query, sortField, sortDirection, onQueryChange: setQuery, onSort: handleSort };
}

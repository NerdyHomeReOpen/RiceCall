import { useEffect, useState } from 'react';

import type * as Types from '@/types';

import { Env } from '@/utils/env';

export type UseStaffListResult = { staffList: Types.Staff[] };

export const useStaffList = (): UseStaffListResult => {
  const [staffList, setStaffList] = useState<Types.Staff[]>([]);

  useEffect(() => {
    let isCancelled = false;

    const load = async () => {
      try {
        const response = await fetch(`${Env.get().DOCS_BASE_URL}/staff.json`);
        if (!response.ok) return;
        const json: unknown = await response.json();
        if (!isCancelled && Array.isArray(json)) setStaffList(json as Types.Staff[]);
      } catch {}
    };

    void load();

    return () => {
      isCancelled = true;
    };
  }, []);

  return { staffList };
};

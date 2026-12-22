import { useEffect, useState } from 'react';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

export type UseStaffListResult = { staffList: Types.Staff[] };

export const useStaffList = (): UseStaffListResult => {
  const [staffList, setStaffList] = useState<Types.Staff[]>([]);

  useEffect(() => {
    let isCancelled = false;

    const load = async () => {
      const result = await ipc.api.fetchStaffList();
      if (!isCancelled && result.ok) setStaffList(result.data);
    };

    void load();

    return () => {
      isCancelled = true;
    };
  }, []);

  return { staffList };
};

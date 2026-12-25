import { useEffect, useState } from 'react';

import * as ipc from '@/main/ipc';

export type UseCountriesResult = { countries: string[] };

export const useCountries = (): UseCountriesResult => {
  const [countries, setCountries] = useState<string[]>([]);

  useEffect(() => {
    let isCancelled = false;

    const load = async () => {
      const result = await ipc.api.fetchCountries();
      if (!isCancelled && result.ok) setCountries(result.data);
    };

    void load();

    return () => {
      isCancelled = true;
    };
  }, []);

  return { countries };
};

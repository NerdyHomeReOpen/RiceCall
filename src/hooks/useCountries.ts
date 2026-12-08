import { useEffect, useState } from 'react';

import { Env } from '@/utils/env';

export type UseCountriesResult = { countries: string[] };

export const useCountries = (): UseCountriesResult => {
  const [countries, setCountries] = useState<string[]>([]);

  useEffect(() => {
    let isCancelled = false;

    const load = async () => {
      try {
        const response = await fetch(`${Env.get().DOCS_BASE_URL}/country.json`);
        if (!response.ok) return;
        const json: unknown = await response.json();
        if (!isCancelled && Array.isArray(json)) setCountries(json as string[]);
      } catch {}
    };

    void load();

    return () => {
      isCancelled = true;
    };
  }, []);

  return { countries };
};

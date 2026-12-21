import { useCallback, useState } from 'react';

import type { HttpMethod } from '@/shared/api-error';
import type { ApiFailure } from '@/shared/http';

import { handleApiFailure, toFailure } from '@/utils/api-failure';

export type ApiRequestOptions = { method?: HttpMethod; handles?: readonly string[] };

export type ApiRequest = {
  isLoading: boolean;
  error: ApiFailure | null;
  request: <T>(send: () => Promise<T>, options?: ApiRequestOptions) => Promise<T | null>;
};

// A failed request resolves to null instead of throwing; the central handler sees it first, then the screen reads error.
// method defaults to GET, since most ipc.api calls are reads; handles lists the keys the screen shows itself.
export function useApiRequest(): ApiRequest {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ApiFailure | null>(null);

  const request = useCallback(async <T>(send: () => Promise<T>, options?: ApiRequestOptions): Promise<T | null> => {
    setIsLoading(true);
    setError(null);

    try {
      return await send();
    } catch (e) {
      const failure = toFailure(e);
      void handleApiFailure(failure, { method: options?.method ?? 'GET', isHandledByCaller: options?.handles?.includes(failure.message) ?? false });
      setError(failure);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { isLoading, error, request };
}

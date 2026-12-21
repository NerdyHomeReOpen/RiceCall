import { useCallback, useRef, useState } from 'react';

import type { HttpMethod } from '@/shared/api-error';
import type { ApiFailure } from '@/shared/http';

import { handleApiFailure } from '@/utils/api-failure';
import { toFailure } from '@/utils/api-failure-table';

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
  const inFlightRef = useRef(0);

  const request = useCallback(async <T>(send: () => Promise<T>, options?: ApiRequestOptions): Promise<T | null> => {
    inFlightRef.current++;
    setIsLoading(true);
    setError(null);

    try {
      return await send();
    } catch (e) {
      const failure = toFailure(e);
      void handleApiFailure(failure, { method: options?.method ?? 'GET', isHandledByScreen: options?.handles?.includes(failure.message) ?? false });

      // Overlapping requests share one error: the last failure to settle wins, and a later request clears it when it starts.
      setError(failure);

      return null;
    } finally {
      // Loading lasts until the last overlapping request settles.
      inFlightRef.current--;

      if (inFlightRef.current === 0) setIsLoading(false);
    }
  }, []);

  return { isLoading, error, request };
}

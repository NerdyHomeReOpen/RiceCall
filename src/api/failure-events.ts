import type { ApiFailure } from '@/shared/http';

import Logger from '@/utils/logger';

export type ApiFailureListener = (failure: ApiFailure) => void;

const listeners = new Set<ApiFailureListener>();

// Requests that waited on the same token renewal share one failure object, so it is announced once.
const announced = new WeakSet<ApiFailure>();

function logListenerFailure(e: unknown): void {
  new Logger('API').error(`Failure listener failed: ${e instanceof Error ? e.message : String(e)}`);
}

export function onApiFailure(listener: ApiFailureListener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

// Never waits for a listener, and a listener's failure stays with the listener.
export function emitApiFailure(failure: ApiFailure): void {
  if (announced.has(failure)) return;
  announced.add(failure);

  for (const listener of [...listeners]) {
    try {
      // An async listener returns a promise even though the type says void.
      const result: unknown = listener(failure);

      void Promise.resolve(result).catch(logListenerFailure);
    } catch (e) {
      logListenerFailure(e);
    }
  }
}

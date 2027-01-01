import { MAX_RETRIES, isFailureIn, noResponseFailure, retryDelayMs, shouldRetry, toApiFailure } from '@/shared/api-error';
import type { HttpMethod } from '@/shared/api-error';
import type { ApiResult } from '@/shared/http';

import Logger from '@/utils/logger';

export type ApiRequest<T> = {
  method: HttpMethod;
  url: string;
  // What the log calls this request.
  label: string;
  init?: RequestInit;
  // Reads give up after this long; the default is GET_TIMEOUT_MS. Writes have no timeout.
  timeoutMs?: number;
  // How the body is read; the default takes its JSON. A body that cannot be read may throw.
  readBody?: (response: Response) => Promise<unknown>;
  // The body is null when it is not JSON; returning null marks the answer as unusable.
  toData: (body: unknown) => { data: T; message?: string } | null;
};

const GET_TIMEOUT_MS = 15_000;

async function readJson(response: Response): Promise<unknown> {
  return await response.json();
}

// One attempt. Every outcome resolves to an ApiResult, so a caller never has to catch.
export async function sendRequest<T>(request: ApiRequest<T>): Promise<ApiResult<T>> {
  const { method, url, label, init, timeoutMs = GET_TIMEOUT_MS, readBody = readJson, toData } = request;
  const logger = new Logger('API');

  // Each attempt gets its own timeout; writes have none since a lost answer may still mean the write happened.
  const signal = method === 'GET' ? AbortSignal.timeout(timeoutMs) : undefined;

  let response: Response;
  let body: unknown;

  try {
    response = await fetch(url, { ...init, method, ...(signal && { signal }) });

    body = await readBody(response).catch(() => {
      // The time also covers the body: an answer that is still on its way when it is over did not arrive.
      if (signal?.aborted) throw signal.reason;

      // A body that is empty, not JSON or cut off reads the same: there is nothing to use.
      return null;
    });
  } catch (e) {
    const error = noResponseFailure(e);
    logger.error(`HTTP ${method} ${label} [${error.status}]: ${error.message}`);
    return { ok: false, error };
  }

  const parsed = response.ok ? toData(body) : null;

  if (!parsed) {
    // Gateway errors from Cloudflare arrive as HTML pages, which toApiFailure turns into service-unavailable with the status kept.
    const error = toApiFailure(response.status, response.ok ? null : body);

    logger.error(`HTTP ${method} ${label} [${error.status}]: ${error.message}`);
    return { ok: false, error };
  }

  logger.info(`HTTP ${method} ${label} [${response.status}]: ${parsed.message ?? ''}`);
  return { ok: true, data: parsed.data, ...(parsed.message === undefined ? {} : { message: parsed.message }) };
}

export async function withRetry<T>(method: HttpMethod, send: () => Promise<ApiResult<T>>, isTimeoutFinal: boolean = false): Promise<ApiResult<T>> {
  for (let attempt = 0; ; attempt++) {
    const result = await send();
    if (result.ok || attempt >= MAX_RETRIES || !shouldRetry(result.error, method)) return result;
    if (isTimeoutFinal && isFailureIn(result.error, ['message:request-timeout'])) return result;
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs(attempt)));
  }
}

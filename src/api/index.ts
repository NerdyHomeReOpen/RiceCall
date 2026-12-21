import { ApiError, MAX_RETRIES, SESSION_FAILURES, isFailureIn, noResponseFailure, retryDelayMs, shouldRetry, toApiFailure } from '@/shared/api-error';
import type { HttpMethod } from '@/shared/api-error';

import Logger from '@/utils/logger';
import { Env } from '@/utils/env';

import type * as Types from '@/types';

type RequestOptions = {
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
};

const GET_TIMEOUT_MS = 15_000;

let _token: string | null = null;
let renewToken: (() => Promise<boolean>) | null = null;
let pendingRenewal: Promise<boolean> | null = null;

async function withRetry<T>(method: HttpMethod, send: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await send();
    } catch (e) {
      if (attempt >= MAX_RETRIES || !(e instanceof ApiError) || !shouldRetry(e.failure, method)) throw e;
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs(attempt)));
    }
  }
}

// The token check is how a token gets renewed, so its own rejection is final.
async function withTokenRenewal<T>(endpoint: string, send: () => Promise<T>): Promise<T> {
  try {
    return await send();
  } catch (e) {
    const shouldAttemptRenewal = endpoint !== '/token/verify' && isLoginRequired(e);
    if (!shouldAttemptRenewal || !(await renewRejectedToken())) throw e;
    return await send();
  }
}

// Without a response there is no status to read, so the failure says whether the request timed out or never arrived.
async function fetchResponse(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (e) {
    throw new ApiError(noResponseFailure(e));
  }
}

export function setToken(token: string): void {
  _token = token;
}

export function getToken(): string | null {
  return _token;
}

export function removeToken(): void {
  _token = null;
}

export function isLoginRequired(error: unknown): boolean {
  return error instanceof ApiError && isFailureIn(error.failure, SESSION_FAILURES);
}

export function setTokenRenewer(renewer: () => Promise<boolean>): void {
  renewToken = renewer;
}

// Concurrent renewals would each issue a new token and invalidate the others, so they share one.
export async function renewRejectedToken(): Promise<boolean> {
  if (!renewToken) return false;
  pendingRenewal ??= renewToken().finally(() => (pendingRenewal = null));
  return await pendingRenewal;
}

export async function handleResponse<Data>(response: Response, method: HttpMethod): Promise<Types.HttpSuccess<Data>> {
  // Gateway errors from Cloudflare arrive as HTML pages, which toApiFailure turns into service-unavailable with the status kept.
  const result = await response.json().catch(() => null);

  if (!response.ok || !result) {
    const failure = toApiFailure(response.status, result);
    new Logger('API').error(`HTTP ${method} ${response.url} [${failure.status}]: ${failure.message}`);
    throw new ApiError(failure);
  } else {
    new Logger('API').info(`HTTP ${method} ${response.url} [${response.status}]: ${result.message}`);
    return { data: result.data, message: result.message ?? '' };
  }
}

// Main Service reads every query value as a string and parses it back, so an unset value is left out.
function toSearch(query: Partial<Record<string, string | number>>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== '') search.set(key, String(value));
  return search.toString();
}

export async function get<P extends Types.MainServiceGetPath>(path: P, query: Types.MainServiceQuery<P>, options?: RequestOptions): Promise<Types.HttpSuccess<Types.MainServiceData<P>>> {
  const endpoint = `${path}?${toSearch(query)}`;

  return await withRetry('GET', () =>
    withTokenRenewal(endpoint, async () => {
      const response = await fetchResponse(`${Env.get().MAIN_SERVICE_URL}${endpoint}`, {
        headers: {
          ...(options?.headers || {}),
          Authorization: `Bearer ${_token}`,
        },
        signal: AbortSignal.timeout(GET_TIMEOUT_MS),
      });

      return await handleResponse<Types.MainServiceData<P>>(response, 'GET');
    }),
  );
}

export async function post<P extends Types.MainServicePostPath>(endpoint: P, data: Types.MainServiceBody<P>, options?: RequestOptions): Promise<Types.HttpSuccess<Types.MainServiceData<P>>> {
  return await withRetry('POST', () =>
    withTokenRenewal(endpoint, async () => {
      const isFormData = data instanceof FormData;

      const headers = new Headers({
        ...(options?.headers || {}),
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        Authorization: `Bearer ${_token}`,
      });

      const response = await fetchResponse(`${Env.get().MAIN_SERVICE_URL}${endpoint}`, {
        method: 'POST',
        headers: headers,
        credentials: options?.credentials || 'omit',
        body: isFormData ? data : JSON.stringify(data),
      });

      return await handleResponse<Types.MainServiceData<P>>(response, 'POST');
    }),
  );
}

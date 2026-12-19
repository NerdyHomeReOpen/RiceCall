import Logger from '@/utils/logger';
import { Env } from '@/utils/env';

import type * as Types from '@/types';

type RequestOptions = {
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
};

const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 500;
const GET_TIMEOUT_MS = 15_000;
const GET_RETRY_STATUSES = new Set([502, 503, 504, 520, 521, 522, 523, 524]);

let _token: string | null = null;
let renewToken: (() => Promise<boolean>) | null = null;
let pendingRenewal: Promise<boolean> | null = null;

// A POST may already have been applied when the gateway or connection failed; 503 means the service never took it.
function shouldRetry(error: unknown, method: 'GET' | 'POST'): boolean {
  if (error instanceof ApiError) return method === 'GET' ? GET_RETRY_STATUSES.has(error.status) : error.status === 503;
  const isNetworkFailure = error instanceof TypeError || (error instanceof DOMException && error.name === 'TimeoutError');
  return method === 'GET' && isNetworkFailure;
}

async function withRetry<T>(method: 'GET' | 'POST', send: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await send();
    } catch (e) {
      if (attempt >= MAX_RETRIES || !shouldRetry(e, method)) throw e;
      await new Promise((resolve) => setTimeout(resolve, RETRY_BASE_DELAY_MS * 2 ** attempt + Math.random() * RETRY_BASE_DELAY_MS));
    }
  }
}

function isRejectedToken(error: unknown): boolean {
  return error instanceof Error && isInvalidTokenError(error);
}

// The token check is how a token gets renewed, so its own rejection is final.
async function withTokenRenewal<T>(endpoint: string, send: () => Promise<T>): Promise<T> {
  try {
    return await send();
  } catch (e) {
    const shouldAttemptRenewal = endpoint !== '/token/verify' && isRejectedToken(e);
    if (!shouldAttemptRenewal || !(await renewRejectedToken())) throw e;
    return await send();
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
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

export function isInvalidTokenError(error: Error): boolean {
  return error.message === 'message:invalid-token';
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

export async function handleResponse<Data>(response: Response, method: 'GET' | 'POST'): Promise<Types.HttpSuccess<Data>> {
  // Gateway errors from Cloudflare arrive as HTML pages; the status is what tells them apart.
  const result = await response.json().catch(() => null);

  if (!response.ok || !result) {
    const message = result?.message ?? `HTTP ${response.status}`;
    new Logger('API').error(`HTTP ${method} ${response.url} [${response.status}]: ${message}`);
    throw new ApiError(message, response.status);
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
      const response = await fetch(`${Env.get().MAIN_SERVICE_URL}${endpoint}`, {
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

      const response = await fetch(`${Env.get().MAIN_SERVICE_URL}${endpoint}`, {
        method: 'POST',
        headers: headers,
        credentials: options?.credentials || 'omit',
        body: isFormData ? data : JSON.stringify(data),
      });

      return await handleResponse<Types.MainServiceData<P>>(response, 'POST');
    }),
  );
}

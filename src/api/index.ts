import { SESSION_FAILURES, isFailureIn, noResponseFailure } from '@/shared/api-error';
import type { HttpMethod } from '@/shared/api-error';
import type { ApiResult } from '@/shared/http';

import Logger from '@/utils/logger';
import { Env } from '@/utils/env';

import type * as Types from '@/types';

import { emitApiFailure } from './failure-events';
import { sendRequest, withRetry } from './request';

type RequestOptions = {
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
  // The request that checks the session itself: renewing would wait on its own answer, and its caller decides what a refusal means.
  isSessionCheck?: boolean;
  timeoutMs?: number;
  // A read with a long timeout says so once it is over, instead of taking as long again.
  isTimeoutFinal?: boolean;
};

let _token: string | null = null;
let renewToken: (() => Promise<ApiResult<null>>) | null = null;
let pendingRenewal: Promise<ApiResult<null>> | null = null;

export function setToken(token: string): void {
  _token = token;
}

export function getToken(): string | null {
  return _token;
}

export function removeToken(): void {
  _token = null;
}

export function setTokenRenewer(renewer: () => Promise<ApiResult<null>>): void {
  renewToken = renewer;
}

async function runRenewal(): Promise<ApiResult<null>> {
  if (!renewToken) return { ok: false, error: { status: 401, message: 'message:login-required' } };

  try {
    return await renewToken();
  } catch (e) {
    new Logger('API').error(`Token renewal failed: ${e instanceof Error ? e.message : String(e)}`);
    return { ok: false, error: noResponseFailure(e) };
  }
}

// Concurrent renewals would each issue a new token and invalidate the others, so they share one.
export async function renewRejectedToken(): Promise<ApiResult<null>> {
  pendingRenewal ??= runRenewal().finally(() => (pendingRenewal = null));
  return await pendingRenewal;
}

// Renewal sits outside the retries, so a renewal that fails is the request's answer and is not repeated by them.
async function sendWithSession<T>(method: HttpMethod, send: () => Promise<ApiResult<T>>, { isSessionCheck, isTimeoutFinal }: RequestOptions = {}): Promise<ApiResult<T>> {
  let result = await withRetry(method, send, isTimeoutFinal);
  if (isSessionCheck) return result;

  if (!result.ok && isFailureIn(result.error, SESSION_FAILURES)) {
    const renewal = await renewRejectedToken();
    result = renewal.ok ? await withRetry(method, send, isTimeoutFinal) : renewal;
  }

  if (!result.ok) emitApiFailure(result.error);
  return result;
}

function toMainServiceData<T>(body: unknown): { data: T; message: string } | null {
  if (typeof body !== 'object' || body === null) return null;
  const { data, message } = body as { data: T; message?: string };
  return { data, message: message ?? '' };
}

// Main Service reads every query value as a string and parses it back, so an unset value is left out.
function toSearch(query: Partial<Record<string, string | number>>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== '') search.set(key, String(value));
  return search.toString();
}

export async function get<P extends Types.MainServiceGetPath>(path: P, query: Types.MainServiceQuery<P>, options?: RequestOptions): Promise<ApiResult<Types.MainServiceData<P>>> {
  const url = `${Env.get().MAIN_SERVICE_URL}${path}?${toSearch(query)}`;

  // The headers are built for each attempt, so one sent after a renewal carries the new token.
  // Without no-store, a browser holds a read back until an earlier one of the same address has ended, as when a window is closed and opened again.
  const send = () =>
    sendRequest<Types.MainServiceData<P>>({
      method: 'GET',
      url,
      label: url,
      init: { cache: 'no-store', headers: { ...options?.headers, Authorization: `Bearer ${_token}` } },
      timeoutMs: options?.timeoutMs,
      toData: toMainServiceData,
    });

  return await sendWithSession('GET', send, options);
}

export async function post<P extends Types.MainServicePostPath>(path: P, data: Types.MainServiceBody<P>, options?: RequestOptions): Promise<ApiResult<Types.MainServiceData<P>>> {
  const url = `${Env.get().MAIN_SERVICE_URL}${path}`;
  const isFormData = data instanceof FormData;

  const send = () =>
    sendRequest<Types.MainServiceData<P>>({
      method: 'POST',
      url,
      label: url,
      init: {
        headers: { ...options?.headers, ...(isFormData ? {} : { 'Content-Type': 'application/json' }), Authorization: `Bearer ${_token}` },
        credentials: options?.credentials || 'omit',
        body: isFormData ? data : JSON.stringify(data),
      },
      toData: toMainServiceData,
    });

  return await sendWithSession('POST', send, options);
}

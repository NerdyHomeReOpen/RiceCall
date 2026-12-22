// Copied from RiceCallBlueprint/shared/api-error.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
import type { ApiFailure } from './http';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

// The one error every transport throws, so callers branch on failure.message (the i18n key) instead of parsing text.
export class ApiError extends Error {
  readonly failure: ApiFailure;

  constructor(failure: ApiFailure) {
    super(failure.message);
    this.failure = failure;
    this.name = 'ApiError';
  }
}

// Keys of the shared handling table; every platform's central handler branches on these, never on the status.
export const SESSION_FAILURES = ['message:login-required'] as const;

export const ACCOUNT_FAILURES = ['message:account-suspended', 'message:unactivated-account'] as const;
export const VERSION_FAILURES = ['message:version-too-low'] as const;

// Failures the one listener of each runtime handles, so a caller never shows them itself.
export const CENTRAL_FAILURES: readonly string[] = [...SESSION_FAILURES, ...ACCOUNT_FAILURES, ...VERSION_FAILURES];

export const MAX_RETRIES = 3;
const GATEWAY_STATUSES = new Set([502, 503, 504, 520, 521, 522, 523, 524]);

export function isApiFailure(value: unknown): value is ApiFailure {
  if (typeof value !== 'object' || value === null) return false;
  const { status, message } = value as Record<string, unknown>;
  return typeof status === 'number' && typeof message === 'string';
}

// Gateways and proxies answer HTML or empty bodies; those become service-unavailable with the status kept.
export function toApiFailure(status: number, body: unknown): ApiFailure {
  if (typeof body !== 'object' || body === null || typeof (body as Record<string, unknown>).message !== 'string') {
    return { status: status || 502, message: 'message:service-unavailable' };
  }

  const { message, data } = body as { message: string; data?: ApiFailure['data'] };
  return data === undefined ? { status, message } : { status, message, data };
}

// Status 0 means no response arrived, which lets shouldRetry tell "never reached the server" from a 503.
export function noResponseFailure(error: unknown): ApiFailure {
  const isTimeout = error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError');
  return { status: 0, message: isTimeout ? 'message:request-timeout' : 'message:service-unavailable' };
}

export function isFailureIn(failure: ApiFailure, keys: readonly string[]): boolean {
  return keys.includes(failure.message);
}

// Reads retry whenever no answer or a gateway error came back; writes only on an explicit 503, since a lost response may mean the write happened.
export function shouldRetry(failure: ApiFailure, method: HttpMethod): boolean {
  if (method === 'GET') return failure.status === 0 || GATEWAY_STATUSES.has(failure.status);
  return failure.status === 503;
}

export function retryDelayMs(attempt: number): number {
  return 500 * 2 ** attempt + Math.random() * 500;
}

type FetchErrorParts = { response?: { status: number }; data?: unknown; cause?: unknown };

// Reads what ofetch's $fetch throws: a FetchError with a response when the server answered, otherwise with the network or abort error as its cause.
export function readFetchFailure(caught: unknown): ApiFailure {
  const { response, data, cause } = (typeof caught === 'object' && caught !== null ? caught : {}) as FetchErrorParts;
  if (response) return toApiFailure(response.status, data);
  return noResponseFailure(cause ?? caught);
}

// Calls send until it succeeds or shouldRetry says stop, then throws ApiError; send is called afresh each attempt so every attempt gets its own timeout.
export async function sendWithRetry<T>(send: () => Promise<T>, method: HttpMethod, readFailure: (caught: unknown) => ApiFailure, attempt = 0): Promise<T> {
  try {
    return await send();
  } catch (caught: unknown) {
    const failure = caught instanceof ApiError ? caught.failure : readFailure(caught);
    if (attempt >= MAX_RETRIES || !shouldRetry(failure, method)) throw new ApiError(failure);
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs(attempt)));
    return await sendWithRetry(send, method, readFailure, attempt + 1);
  }
}

import Logger from '@/utils/logger';
import Env from '@/utils/env';

type RequestOptions = {
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
};

type ApiRequestData = Record<string, unknown>;

let _token: string | null = null;

export function setToken(token: string): void {
  _token = token;
}

export function getToken(): string | null {
  return _token;
}

export function removeToken(): void {
  _token = null;
}

// Main Service answers a token that expired or was replaced by a newer login with this message.
export function isInvalidTokenError(error: Error): boolean {
  return error.message === 'message:invalid-token';
}

function isRejectedToken(error: unknown): boolean {
  return error instanceof Error && isInvalidTokenError(error);
}

let renewToken: (() => Promise<boolean>) | null = null;
let pendingRenewal: Promise<boolean> | null = null;

// Set by the auth module: renews a token Main Service rejected, or ends the session when it cannot.
export function setTokenRenewer(renewer: () => Promise<boolean>): void {
  renewToken = renewer;
}

// Requests rejected at the same time wait for one renewal.
export async function renewRejectedToken(): Promise<boolean> {
  if (!renewToken) return false;
  pendingRenewal ??= renewToken().finally(() => (pendingRenewal = null));
  return await pendingRenewal;
}

// The token check is how a token gets renewed, so its own rejection is final.
async function withTokenRenewal<T>(endpoint: string, send: () => Promise<T>): Promise<T> {
  try {
    return await send();
  } catch (e) {
    if (endpoint === '/token/verify' || !isRejectedToken(e) || !(await renewRejectedToken())) throw e;
    return await send();
  }
}

export async function handleResponse<T>(response: Response, method: 'GET' | 'POST'): Promise<T> {
  const result = await response.json();

  if (!response.ok) {
    new Logger('API').error(`HTTP ${method} ${response.url} [${response.status}]: ${result.message}`);
    throw new Error(result.message);
  } else {
    new Logger('API').info(`HTTP ${method} ${response.url} [${response.status}]: ${result.message}`);
    if (result.data) result.data.message = result.message || '';
    return result.data;
  }
}

export async function get<T>(endpoint: string, options?: RequestOptions, maxRetry = 3, retryCount = 0): Promise<T | null> {
  try {
    return await withTokenRenewal(endpoint, async () => {
      const response = await fetch(`${Env.get().MAIN_SERVICE_URL}${endpoint}`, {
        headers: {
          ...(options?.headers || {}),
          Authorization: `Bearer ${_token}`,
        },
      });

      return await handleResponse<T>(response, 'GET');
    });
  } catch (e) {
    if (retryCount < maxRetry && !isRejectedToken(e)) {
      return await get(endpoint, options, maxRetry, retryCount + 1);
    }

    throw e;
  }
}

export async function post<T>(endpoint: string, data: ApiRequestData | FormData, options?: RequestOptions, maxRetry = 3, retryCount = 0): Promise<T | null> {
  try {
    return await withTokenRenewal(endpoint, async () => {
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

      return await handleResponse<T>(response, 'POST');
    });
  } catch (e) {
    if (retryCount < maxRetry && !isRejectedToken(e)) {
      return await post(endpoint, data, options, maxRetry, retryCount + 1);
    }

    throw e;
  }
}

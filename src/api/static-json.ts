import type { ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import { Env } from '@/utils/env';

import { sendRequest, withRetry } from '@/api/request';

const MANIFEST_TIMEOUT_MS = 5_000;

type Shape<T> = (body: unknown) => body is T;

const isObject: Shape<Record<string, unknown>> = (body): body is Record<string, unknown> => typeof body === 'object' && body !== null && !Array.isArray(body);
const isList = <T>(body: unknown): body is T[] => Array.isArray(body);

// StaticJson is public: no token, no failure event, so an answer that is not the expected shape is only a failure.
function read<T>(path: string, isShape: Shape<T>, timeoutMs?: number): () => Promise<ApiResult<T>> {
  return async () => {
    const baseUrl = Env.get().DOCS_BASE_URL;
    if (!baseUrl) return { ok: false, error: { status: 0, message: 'message:service-unavailable' } };

    return await sendRequest({
      method: 'GET',
      url: `${baseUrl.replace(/\/$/, '')}${path}`,
      label: `static json ${path}`,
      ...(timeoutMs === undefined ? {} : { timeoutMs }),
      toData: (body) => (isShape(body) ? { data: body } : null),
    });
  };
}

// The manifest only decides whether cached strings are stale, so it is tried once and quickly.
export async function getManifest(): Promise<ApiResult<{ version?: string }>> {
  return await read('/manifest.json', (body): body is { version?: string } => isObject(body), MANIFEST_TIMEOUT_MS)();
}

// Tried once: the App waits for the strings before any window opens, so retries would only delay the start.
export async function getLocale(locale: string, namespace: string): Promise<ApiResult<Record<string, unknown>>> {
  return await read(`/locales/${locale}/${namespace}.json`, isObject)();
}

export async function getCountries(): Promise<ApiResult<string[]>> {
  return await withRetry('GET', read('/country.json', isList<string>));
}

export async function getStaffList(): Promise<ApiResult<Types.Staff[]>> {
  return await withRetry('GET', read('/staff.json', isList<Types.Staff>));
}

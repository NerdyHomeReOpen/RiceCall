import type { ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import { Env } from '@/utils/env';

import { sendRequest, withRetry } from '@/api/request';
import type { ApiRequest } from '@/api/request';

const MANIFEST_TIMEOUT_MS = 5_000;

type Shape<T> = (body: unknown) => body is T;

const isObject: Shape<Record<string, unknown>> = (body): body is Record<string, unknown> => typeof body === 'object' && body !== null && !Array.isArray(body);
const isLocaleFile: Shape<Types.LocaleFile> = (body): body is Types.LocaleFile => isObject(body) && isObject(body.strings);
const isList = <T>(body: unknown): body is T[] => Array.isArray(body);

// StaticJson is public: no token, no failure event, so an answer that is not the expected shape is only a failure.
function read<T>(path: string, isShape: Shape<T>, options: Pick<ApiRequest<T>, 'init' | 'readBody' | 'timeoutMs'> = {}): () => Promise<ApiResult<T>> {
  return async () => {
    const baseUrl = Env.get().DOCS_BASE_URL;
    if (!baseUrl) return { ok: false, error: { status: 0, message: 'message:service-unavailable' } };

    return await sendRequest({
      method: 'GET',
      url: `${baseUrl.replace(/\/$/, '')}${path}`,
      label: `static json ${path}`,
      ...options,
      toData: (body) => (isShape(body) ? { data: body } : null),
    });
  };
}

// The manifest only decides whether cached strings are stale, so it is tried once and quickly.
export async function getManifest(): Promise<ApiResult<Types.StaticManifest>> {
  return await read('/manifest.json', (body): body is Types.StaticManifest => isObject(body), { timeoutMs: MANIFEST_TIMEOUT_MS })();
}

// The checksum is that of the bytes of the file, which are gone once the JSON has been read.
async function isOtherFile(bytes: ArrayBuffer, sha256: string | undefined): Promise<boolean> {
  // crypto.subtle only exists in secure contexts; on plain http a file counts as the right one.
  if (!sha256 || !crypto.subtle) return false;

  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('') !== sha256;
}

// Tried once: the App waits for the strings before any window opens, so retries would only delay the start.
export async function getLocale({ locale, namespace, sha256 }: Types.LocaleRequest): Promise<ApiResult<Types.LocaleFile>> {
  const readBody = async (response: Response) => {
    const bytes = await response.arrayBuffer();
    return { strings: JSON.parse(new TextDecoder().decode(bytes)) as unknown, isMismatched: await isOtherFile(bytes, sha256) };
  };

  // Strings are only asked for when none are kept or after an update, so the copy that the browser may still have is checked first.
  return await read(`/locales/${locale}/${namespace}.json`, isLocaleFile, { init: { cache: 'no-cache' }, readBody })();
}

export async function getCountries(): Promise<ApiResult<string[]>> {
  return await withRetry('GET', read('/country.json', isList<string>));
}

export async function getStaffList(): Promise<ApiResult<Types.Staff[]>> {
  return await withRetry('GET', read('/staff.json', isList<Types.Staff>));
}

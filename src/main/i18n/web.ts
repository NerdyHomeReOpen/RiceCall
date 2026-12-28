import type { ApiResult } from '@/shared/http';
import { DEFAULT_LOCALE } from '@/shared/locales';

import type * as Types from '@/types';

import { NAMESPACES } from '@/utils/i18n';

import type { LocaleStorage } from './locale-files';
import { LocaleFiles } from './locale-files';

const browserStorage: LocaleStorage = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
  keys: () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? ''),
};

const localeFiles = new LocaleFiles(browserStorage);

export async function fetchStrings(request: Types.StringsRequest): Promise<ApiResult<Types.LocaleStrings>> {
  return await localeFiles.read(request);
}

// Resolves when the screens can show their text, also when it cannot be read. They ask for the same files, which are downloaded only once.
export async function waitForStrings(locale: Types.Locale): Promise<void> {
  await Promise.all([locale, DEFAULT_LOCALE].flatMap((code) => NAMESPACES.map((namespace) => fetchStrings({ locale: code, namespace }))));
}

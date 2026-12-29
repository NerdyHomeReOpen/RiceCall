import i18next from 'i18next';
import type { BackendModule, ReadCallback, ThirdPartyModule } from 'i18next';

import type { ApiResult } from '@/shared/http';
import { DEFAULT_LOCALE, LOCALE_CODES } from '@/shared/locales';

import type * as Types from '@/types';

export const NAMESPACES = ['app', 'rpc', 'message', 'country', 'badge', 'position', 'system'];

type ReadStrings = (request: Types.StringsRequest) => Promise<ApiResult<Types.LocaleStrings>>;

function createBackend(readStrings: ReadStrings): BackendModule {
  return {
    type: 'backend',
    init: () => {},
    read: (locale: string, namespace: string, callback: ReadCallback) => {
      // Both outcomes go through one then, so a throw inside callback cannot reach the rejection handler and call it twice.
      void readStrings({ locale, namespace }).then(
        (result) => (result.ok ? callback(null, result.data) : callback(new Error(result.error.message), null)),
        (e: unknown) => callback(e instanceof Error ? e : new Error(String(e)), null),
      );
    },
  };
}

// Resolves once the strings are there, or cannot be read: the App then shows those of the default language, or the keys.
export async function startI18n(locale: Types.Locale, readStrings: ReadStrings, modules: ThirdPartyModule[] = []): Promise<void> {
  [createBackend(readStrings), ...modules].forEach((module) => i18next.use(module));

  await i18next.init({
    lng: locale,
    fallbackLng: DEFAULT_LOCALE,
    supportedLngs: [...LOCALE_CODES],
    ns: NAMESPACES,
    defaultNS: 'app',
    fallbackNS: ['app'],
    interpolation: { escapeValue: false },
    load: 'currentOnly',
    nonExplicitSupportedLngs: false,
  });
}

import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { ApiResult } from '@/shared/http';
import { DEFAULT_LOCALE, LOCALE_CODES } from '@/shared/locales';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { I18nStorage } from './storage';

const I18N_VERSION_KEY = 'i18n-version';
const I18N_CACHE_PREFIX = 'i18n-cache:';

export type I18nSource = {
  getManifest: () => Promise<ApiResult<{ version?: string }>>;
  getLocale: (locale: string, namespace: string) => Promise<ApiResult<Record<string, unknown>>>;
};

function cacheKey(lng: string, ns: string): string {
  return `${I18N_CACHE_PREFIX}${lng}:${ns}`;
}

function readCache(lng: string, ns: string): Record<string, unknown> | null {
  try {
    const raw = I18nStorage.get().getItem(cacheKey(lng, ns));
    if (!raw) return null;
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    I18nStorage.get().removeItem(cacheKey(lng, ns));
    return null;
  }
}

function writeCache(lng: string, ns: string, data: Record<string, unknown>): void {
  try {
    I18nStorage.get().setItem(cacheKey(lng, ns), JSON.stringify(data));
  } catch {
    new Logger('I18N').warn('Storage write failed');
  }
}

function purgeCache(): void {
  const keysToRemove = I18nStorage.get()
    .keys()
    .filter((k) => k.startsWith(I18N_CACHE_PREFIX));

  keysToRemove.forEach((k) => I18nStorage.get().removeItem(k));
}

// A source can reject, e.g. an ipc call without a handler; that is a failed read like any other.
function failureOf(e: unknown): ApiResult<never> {
  return { ok: false, error: { status: 0, message: e instanceof Error ? e.message : String(e) } };
}

async function checkCacheVersion(source: I18nSource): Promise<void> {
  const result = await source.getManifest().catch(failureOf);

  if (!result.ok) {
    new Logger('I18N').warn(`Fetch manifest.json failed, using existing cache: ${result.error.message}`);
    return;
  }

  const remoteVersion = typeof result.data.version === 'string' ? result.data.version : null;

  if (!remoteVersion) {
    new Logger('I18N').warn('Skipped i18n cache invalidation: manifest.json missing version field');
    return;
  }

  const cachedVersion = I18nStorage.get().getItem(I18N_VERSION_KEY);

  if (cachedVersion !== remoteVersion) {
    purgeCache();
    I18nStorage.get().setItem(I18N_VERSION_KEY, remoteVersion);
  }
}

class HttpBackend {
  type = 'backend' as const;
  constructor(private source: I18nSource) {}

  read(lng: string, ns: string, callback: (error: Error | null, data: Record<string, unknown> | null) => void) {
    const cached = readCache(lng, ns);

    if (cached) {
      callback(null, cached);
      return;
    }

    // Both outcomes go through one then, so a throw inside callback cannot reach the rejection handler and call it twice.
    void this.source.getLocale(lng, ns).then(
      (result) => {
        if (!result.ok) {
          callback(new Error(result.error.message), null);
          return;
        }

        writeCache(lng, ns, result.data);
        callback(null, result.data);
      },
      (e: unknown) => callback(e instanceof Error ? e : new Error(String(e)), null),
    );
  }
}

let initPromise: Promise<void> | null = null;

// The first call starts i18n and later calls share it: the web build runs main and screens in one place.
export function initI18n(source: I18nSource): Promise<void> {
  initPromise ??= I18nStorage.load()
    .then(() => checkCacheVersion(source))
    .then(() =>
      i18next
        .use(new HttpBackend(source))
        .use(initReactI18next)
        .init({
          lng: DEFAULT_LOCALE,
          fallbackLng: DEFAULT_LOCALE,
          supportedLngs: [...LOCALE_CODES],
          ns: ['app', 'rpc', 'message', 'country', 'badge', 'position', 'system'],
          defaultNS: 'app',
          fallbackNS: ['app'],
          interpolation: { escapeValue: false },
          load: 'currentOnly' as const,
          nonExplicitSupportedLngs: false,
        }),
    )
    .then(() => undefined);

  return initPromise;
}

export function t(key: string, params?: Record<string, string>): string {
  if (!i18next.isInitialized) {
    new Logger('I18N').error('Translation failed: i18next is not initialized');
    return key;
  }

  return i18next.t(key, params);
}

export function changeLocale(locale: Types.Locale): void {
  if (!i18next.isInitialized) {
    new Logger('I18N').error('Translation failed: i18next is not initialized');
    return;
  }

  i18next.changeLanguage(locale);
}

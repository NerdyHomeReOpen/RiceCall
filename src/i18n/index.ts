import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

import type * as Types from '@/types';

import { DEFAULT_LOCALE, LOCALE_CODES } from '@/shared/locales';

import Logger from '@/utils/logger';
import { Env } from '@/utils/env';

import { I18nStorage } from './storage';

const I18N_VERSION_KEY = 'i18n-version';
const I18N_CACHE_PREFIX = 'i18n-cache:';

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

async function checkCacheVersion(): Promise<void> {
  const baseUrl = Env.get().DOCS_BASE_URL;
  if (!baseUrl) return;

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/manifest.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const manifest = (await response.json()) as Record<string, unknown>;
    const remoteVersion = typeof manifest.version === 'string' ? manifest.version : null;

    if (!remoteVersion) {
      new Logger('I18N').warn('Skipped i18n cache invalidation: manifest.json missing version field');
      return;
    }

    const cachedVersion = I18nStorage.get().getItem(I18N_VERSION_KEY);

    if (cachedVersion !== remoteVersion) {
      purgeCache();
      I18nStorage.get().setItem(I18N_VERSION_KEY, remoteVersion);
    }
  } catch (e) {
    new Logger('I18N').warn(`Fetch manifest.json failed, using existing cache: ${e instanceof Error ? e.message : String(e)}`);
  }
}

class HttpBackend {
  type = 'backend' as const;

  read(lng: string, ns: string, callback: (error: Error | null, data: Record<string, unknown> | null) => void) {
    const cached = readCache(lng, ns);

    if (cached) {
      callback(null, cached);
      return;
    }

    const baseUrl = Env.get().DOCS_BASE_URL;

    if (!baseUrl) {
      callback(new Error('DOCS_BASE_URL is not configured'), null);
      return;
    }

    fetch(`${baseUrl.replace(/\/$/, '')}/locales/${lng}/${ns}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
        return response.json();
      })
      .then((data: Record<string, unknown>) => {
        writeCache(lng, ns, data);
        callback(null, data);
      })
      .catch((error: unknown) => callback(error instanceof Error ? error : new Error(String(error)), null));
  }
}

export const i18nReady = I18nStorage.load()
  .then(() => checkCacheVersion())
  .then(() =>
    i18next
      .use(new HttpBackend())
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
  );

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

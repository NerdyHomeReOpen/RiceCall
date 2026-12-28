import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { startI18n } from '@/utils/i18n';
import Logger from '@/utils/logger';
import { isRenderer } from '@/utils/platform';

const OLD_CACHE_PATTERN = /^i18n-(?:version$|cache:)/;

interface I18nProviderProps {
  children: ReactNode;
}

let startPromise: Promise<void> | null = null;

// Up to 0.5.1 the windows of the desktop App kept strings of their own. In the web version the same keys are the only copy.
function removeOldCache(): void {
  if (!isRenderer()) return;
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '');
  keys.filter((key) => OLD_CACHE_PATTERN.test(key)).forEach((key) => localStorage.removeItem(key));
}

const I18nProvider = ({ children }: I18nProviderProps): ReactNode => {
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    removeOldCache();

    // In development React runs an effect twice, and i18next can only be started once.
    startPromise ??= startI18n(ipc.systemSettings.locale.get(), ipc.i18n.fetchStrings, [initReactI18next]);

    void startPromise.then(() => setIsLoaded(true));
  }, []);

  useEffect(() => {
    if (!isLoaded) return;

    const changeLocale = (locale: Types.Locale) => {
      if (!locale || locale === i18next.language) return;
      new Logger('LOCALE').info(`Locale updated: ${locale}`);
      void i18next.changeLanguage(locale);
    };

    // The user may have chosen another language while the strings were loading.
    changeLocale(ipc.systemSettings.locale.get());

    const unsubscribe = ipc.systemSettings.locale.onUpdate(changeLocale);
    return () => unsubscribe();
  }, [isLoaded]);

  return isLoaded ? children : null;
};

I18nProvider.displayName = 'I18nProvider';

export default I18nProvider;

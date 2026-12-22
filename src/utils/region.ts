import type { Locale } from '@/shared/locales';
import { pickLocale } from '@/shared/locales';

// Main Service decides which content a locale without its own region gets.
export function getRegion(): Locale {
  return pickLocale([navigator.language]);
}

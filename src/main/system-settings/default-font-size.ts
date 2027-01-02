import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { DEFAULT_FONT_SIZE } from '@/constants';

const OLD_DEFAULT_FONT_SIZE = 13;

type FontStore = {
  get: <T extends 'font' | 'fontSize' | 'isFontSizeConverted'>(key: T) => Types.StoreType[T];
  set: (key: 'fontSize' | 'isFontSizeConverted', value: number | boolean) => void;
};

// Up to 0.5.1 the default was 13, and the desktop App saves its defaults, so a 13 without a chosen font was most likely never chosen.
// Only the first start looks at it: a 13 that is picked later stays.
export function convertDefaultFontSize(store: FontStore): void {
  try {
    if (store.get('isFontSizeConverted')) return;
    if (!store.get('font') && store.get('fontSize') === OLD_DEFAULT_FONT_SIZE) store.set('fontSize', DEFAULT_FONT_SIZE);
    store.set('isFontSizeConverted', true);
  } catch (e) {
    new Logger('SYSTEM_SETTINGS').error(`Converting the default font size failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}

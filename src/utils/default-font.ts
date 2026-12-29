import type * as Types from '@/types';

// What `html, body` in globals.css uses, which comes after the Windows fonts here.
const APP_FONT = 'arial, sans-serif';

const WINDOWS_FONTS: Partial<Record<Types.Locale, string>> = {
  'zh-TW': 'PMingLiU, 新細明體',
  'zh-CN': 'SimSun, 宋体',
};

// The font of a user who has not chosen one, or null for the one in globals.css.
export function getDefaultFont(locale: Types.Locale, userAgent: string = navigator.userAgent): string | null {
  const font = /Windows/.test(userAgent) ? WINDOWS_FONTS[locale] : undefined;
  return font ? `${font}, ${APP_FONT}` : null;
}

// What texts are shown in. The usual fonts stand behind a chosen one, because it may no longer be on this computer.
export function getFontFamily(font: string, locale: Types.Locale, userAgent: string = navigator.userAgent): string {
  return font ? `${font}, ${APP_FONT}` : (getDefaultFont(locale, userAgent) ?? APP_FONT);
}

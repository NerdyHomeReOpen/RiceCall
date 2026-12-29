import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getDefaultFont, getFontFamily } from '@/utils/default-font';

import { LOCALE_CODES } from '@/shared/locales';

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Electron/39.8.10 Safari/537.36';
const MACOS = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';

test('only Chinese on Windows has a default font of its own, followed by the usual one', () => {
  const fonts = (userAgent) => Object.fromEntries(LOCALE_CODES.map((locale) => [locale, getDefaultFont(locale, userAgent)]).filter(([, font]) => font !== null));
  assert.deepEqual(fonts(WINDOWS), { 'zh-TW': 'PMingLiU, 新細明體, arial, sans-serif', 'zh-CN': 'SimSun, 宋体, arial, sans-serif' });
  assert.deepEqual(fonts(MACOS), {});
  assert.deepEqual(fonts(LINUX), {});
});

test('text is shown in the chosen font, with the usual ones behind it in case it is no longer on the computer', () => {
  assert.equal(getFontFamily('Georgia', 'zh-TW', WINDOWS), 'Georgia, arial, sans-serif');
  assert.equal(getFontFamily('"Segoe UI"', 'en-US', MACOS), '"Segoe UI", arial, sans-serif');
});

test('without a chosen font, text is shown in the default one', () => {
  assert.equal(getFontFamily('', 'zh-TW', WINDOWS), getDefaultFont('zh-TW', WINDOWS));
  assert.equal(getFontFamily('', 'zh-TW', MACOS), 'arial, sans-serif');
});

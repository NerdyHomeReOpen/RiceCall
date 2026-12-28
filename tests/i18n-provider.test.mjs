import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const HELLO = { 'zh-TW': '你好', 'en-US': 'Hello', 'es-ES': 'Hola' };
const OLD_CACHE = { 'i18n-version': 'v1', 'i18n-cache:zh-TW:app': '{"hello":"old"}', 'i18n-cache:en-US:app': '{"hello":"old"}' };
const OTHERS = { 'token': '"kept"', 'my-i18n-version': 'kept' };
const noop = () => {};

window.electronLog = { info: noop, warn: noop, error: noop };

const { createRoot } = await import('react-dom/client');
const { useTranslation } = await import('react-i18next');
const { modules } = await import('@/main/modules');

// i18next starts to load in a timer.
const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 2));
};

// React runs the effects of what was drawn when act ends, so what they start needs a turn of its own.
const perform = async (run) => {
  await act(async () => {
    run();
    await settle();
  });

  await act(settle);
};

function createStorage(values) {
  const map = new Map(Object.entries(values));

  return {
    values: () => Object.fromEntries(map),
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
    key: (index) => [...map.keys()][index] ?? null,
    get length() {
      return map.size;
    },
  };
}

let windowCount = 0;

// Opens a window of the App whose main process sends the strings of a language when `held` allows it, and writes down every text that is drawn.
async function openWindow(t, { locale, kept = {}, held = {}, isDesktop = true, fetchStrings }) {
  t.mock.method(console, 'info', noop);
  const main = { locale, requested: [], drawn: [], listener: null };

  t.mock.getter(modules, 'default', () => ({
    getLocale: () => main.locale,
    fetchStrings:
      fetchStrings ??
      (async (request) => {
        main.requested.push(request);
        await held[request.locale];
        return { ok: true, data: request.namespace === 'app' ? { hello: HELLO[request.locale] } : {} };
      }),
    listen: (channel, listener) => {
      assert.equal(channel, 'locale');
      main.listener = listener;
      return () => (main.listener = null);
    },
  }));

  const userAgent = navigator.userAgent;
  navigator.userAgent = isDesktop ? 'Electron' : 'Chrome';
  const before = globalThis.localStorage;
  globalThis.localStorage = main.storage = createStorage({ ...OTHERS, ...kept });

  // A window has modules of its own.
  const { default: I18nProvider } = await import(`../src/providers/I18n.tsx?window=${++windowCount}`);

  const Screen = () => {
    const text = useTranslation().t('hello');
    if (main.drawn.at(-1) !== text) main.drawn.push(text);
    return text;
  };

  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await perform(() => root.render(createElement(I18nProvider, null, createElement(Screen))));

  t.after(async () => {
    await perform(() => root.unmount());
    assert.equal(main.listener, null);
    document.body.removeChild(container);
    navigator.userAgent = userAgent;
    globalThis.localStorage = before;
  });

  main.choose = (next) =>
    perform(() => {
      main.locale = next;
      main.listener?.(next);
    });

  return main;
}

test('a window is drawn in the chosen language from the start, never in another one first', async (t) => {
  const main = await openWindow(t, { locale: 'en-US' });
  assert.deepEqual(main.drawn, ['Hello']);
  await main.choose('es-ES');
  assert.deepEqual(main.drawn, ['Hello', 'Hola']);
});

test('nothing is drawn before the strings are there, and a language chosen meanwhile is the one that stays', async (t) => {
  let send;
  const main = await openWindow(t, { locale: 'zh-TW', held: { 'zh-TW': new Promise((resolve) => (send = resolve)) } });
  assert.deepEqual(main.drawn, []);
  await main.choose('en-US');
  assert.deepEqual(main.drawn, []);
  await perform(send);
  assert.equal(main.drawn.at(-1), 'Hello');
});

test('a window that gets no strings is drawn all the same', async (t) => {
  const main = await openWindow(t, { locale: 'en-US', fetchStrings: async () => ({ ok: false, error: { status: 0, message: 'message:service-unavailable' } }) });
  assert.deepEqual(main.drawn, ['hello']);
});

test('a window of the desktop App keeps no strings and removes those that it kept before', async (t) => {
  const main = await openWindow(t, { locale: 'en-US', kept: OLD_CACHE });
  assert.deepEqual(main.drawn, ['Hello']);
  await main.choose('es-ES');
  assert.deepEqual(main.storage.values(), OTHERS);
});

test('the web version leaves the strings it keeps alone', async (t) => {
  const main = await openWindow(t, { locale: 'en-US', kept: OLD_CACHE, isDesktop: false });
  assert.deepEqual(main.storage.values(), { ...OTHERS, ...OLD_CACHE });
});

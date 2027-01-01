import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

const STUBS = {
  '@/main/ipc': `
    export const popup = { submit() {}, close() {} };
    export const fontList = { get: () => ['Georgia', '"Segoe UI"'] };
    export const systemSettings = { get: () => globalThis.settings, set: (settings) => globalThis.saved.push(settings), locale: { get: () => 'zh-TW' } };
    export const api = { fetchUserSetting: async () => ({ ok: true, data: {} }) };
    export const socket = { send() {} };
  `,
  '@/providers/SoundPlayer': 'export const useSoundPlayer = () => ({ playSound() {} });',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('stub:') ? { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

window.electronLog = { info: noop, warn: noop, error: noop };
Object.assign(globalThis.navigator, { userAgent: 'Electron', mediaDevices: { enumerateDevices: async () => [], addEventListener: noop, removeEventListener: noop } });

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const { default: SystemSettingPopup } = await import('@/components/views/popups/system-setting');
const { store } = await import('@/store');

async function openFontMenu(t, font) {
  globalThis.saved = [];
  globalThis.settings = { font, fontSize: 12 };
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(Provider, { store }, createElement(SystemSettingPopup, { id: 'systemSetting', userId: 'me' }))));

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const menu = container.find((node) => node.nodeName === 'SELECT' && node.options.some((option) => option.ownText === 'Georgia'));

  return {
    texts: () => menu.options.map((option) => option.ownText),
    shown: () => menu.options.filter((option) => option.selected).map((option) => option.ownText),
    choose: (text) =>
      act(async () => {
        menu.value = menu.options.find((option) => option.ownText === text).value;
        menu.dispatch('change');
      }),
    save: () => act(async () => container.find((node) => node.ownText === 'save').dispatch('click')),
  };
}

test('the font menu starts with the default font, which is shown when none was chosen', async (t) => {
  const menu = await openFontMenu(t, '');
  assert.deepEqual(menu.texts(), ['default-font', 'Georgia', '"Segoe UI"']);
  assert.deepEqual(menu.shown(), ['default-font']);
});

test('choosing the default font again saves an empty font', async (t) => {
  const menu = await openFontMenu(t, 'Georgia');
  assert.deepEqual(menu.shown(), ['Georgia']);
  await menu.choose('default-font');
  await menu.save();
  assert.deepEqual(globalThis.saved, [{ font: '' }]);
});

test('a chosen font that is no longer on the computer stays in the menu', async (t) => {
  const menu = await openFontMenu(t, 'Removed Font');
  assert.deepEqual(menu.texts(), ['default-font', 'Removed Font', 'Georgia', '"Segoe UI"']);
  assert.deepEqual(menu.shown(), ['Removed Font']);
});

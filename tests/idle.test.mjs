// Somebody is idle when they have used neither the mouse nor the keyboard in any window of the App for a while.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { mount } from './web-rtc-stubs.mjs';

const { default: ActionScannerProvider, useActionScanner } = await import('@/providers/ActionScanner');
const { default: LoadingProvider } = await import('@/providers/Loading');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const { default: WebRTCProvider } = await import('@/providers/WebRTC');
const MINUTE = 60_000;

async function open(t) {
  const heard = new Map();
  const { addEventListener, removeEventListener } = window;
  const { listen } = window.ipcRenderer;
  const own = { getIsStatusAutoIdleEnabled: () => true, getStatusAutoIdleMinutes: () => 1 };
  window.addEventListener = (type, listener, options) => heard.set(type, [...(heard.get(type) ?? []), { listener, isCapture: !!options?.capture }]);
  window.removeEventListener = (type, listener) => heard.set(type, heard.get(type)?.filter((entry) => entry.listener !== listener) ?? []);

  Object.assign(window.ipcRenderer, own, {
    listen: (channel, listener) => {
      heard.set(channel, [...(heard.get(channel) ?? []), { listener }]);
      return () => {};
    },
  });

  t.after(() => {
    Object.assign(window, { addEventListener, removeEventListener });
    Object.assign(window.ipcRenderer, { ...Object.fromEntries(Object.keys(own).map((name) => [name, undefined])), listen });
  });

  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
  let isIdling;

  const Screen = () => {
    ({ isIdling } = useActionScanner());
    return null;
  };

  await mount(
    t,
    [SoundPlayerProvider, LoadingProvider, WebRTCProvider, ActionScannerProvider, Screen].reduceRight((children, component) => createElement(component, null, children), null),
  );

  return {
    isIdling: () => isIdling,
    wait: (ms) => act(async () => t.mock.timers.tick(ms)),
    // The menus and the small windows stop some events on their way, so only what listens first hears all of them.
    input: (type) =>
      act(async () =>
        heard
          .get(type)
          ?.filter(({ isCapture }) => isCapture !== false)
          .forEach(({ listener }) => listener({ key: 'a', code: 'KeyA', target: null })),
      ),
  };
}

for (const [name, type] of [
  ['the mouse', 'mousemove'],
  ['a button of the mouse', 'pointerdown'],
  ['the wheel', 'wheel'],
  ['the keyboard', 'keydown'],
  ['a small window of the desktop App', 'popup-input'],
]) {
  test(`${name} keeps the user from becoming idle, and brings them back`, async (t) => {
    const app = await open(t);
    await app.wait(MINUTE - 1_000);
    await app.input(type);
    await app.wait(MINUTE - 1_000);
    assert.equal(app.isIdling(), false);
    await app.wait(1_000);
    assert.equal(app.isIdling(), true);
    await app.input(type);
    assert.equal(app.isIdling(), false);
  });
}

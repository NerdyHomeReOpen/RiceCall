// The button that maximizes a window, from the press or the change by the system to its picture. On macOS it fills the screen.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { connect } from './desktop-window-stubs.mjs';
import { startApp } from './main-process-stubs.mjs';
import { draw, getDefaultUser } from './window-stubs.mjs';

const REACT = import.meta.resolve('react');

const STUBS = {
  'next/dynamic': `import { createElement, use } from "${REACT}"; export default (load) => { const loaded = load(); return (props) => createElement(use(loaded), props); };`,
  '@/providers/ActionScanner': 'export const useActionScanner = () => ({ isIdling: false, isManualIdling: false, setIsManualIdling: () => {} });',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `button-stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('button-stub:') ? { format: 'module', source: STUBS[url.slice('button-stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

const usePlatform = (t, platform) => {
  const { value } = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { value: platform, configurable: true });
  t.after(() => Object.defineProperty(process, 'platform', { value, configurable: true }));
};

const openPopup = (type, id, data) => ({
  open: async (app) => await app.createPopup(type, id, data),
  toElement: async (load) => {
    window.location.search = `?type=${type}&id=${id}`;
    return createElement((await load('app/popup/page.tsx')).default);
  },
});

const WINDOWS = {
  'the main window': {
    open: async (app) => app.mainWindow,
    toElement: async (load) => createElement((await load('components/layout/header/index.tsx')).default, { selectedTab: 'home', onTabSelect: () => {} }),
  },
  'a private chat': openPopup('directMessage', 'directMessage-other', { target: getDefaultUser({ userId: 'other' }) }),
  'the message history': openPopup('chatHistory', 'chatHistory', { targetId: 'other' }),
};

async function openWindow(t, name, platform, options) {
  t.mock.timers.reset();
  usePlatform(t, platform);
  const app = await startApp(t, options);
  const { open, toElement } = WINDOWS[name];
  const browserWindow = await open(app);
  const { load } = await connect(app, browserWindow);
  const { default: ContextMenuProvider } = await load('providers/ContextMenu.tsx');
  const drawn = await draw(t, createElement(ContextMenuProvider, null, await toElement(load)));
  const buttons = () => drawn.all((node) => /(Maxsize|Restore)\.png/.test(node.attributes.class ?? ''));

  return {
    app,
    browserWindow,
    button: () =>
      buttons()
        .map((node) => node.attributes.class.match(/(Maxsize|Restore)\.png/)[1])
        .join(),
    press: () => drawn.click(buttons()[0]),
    change: (makeChange) => act(async () => makeChange(browserWindow)),
  };
}

// The window has got the order but has not changed yet.
function holdChange(browserWindow, methods) {
  let finish = null;

  for (const method of methods) {
    const change = browserWindow[method];
    browserWindow[method] = (...args) => void (finish = () => change(...args));
  }

  return () => finish();
}

for (const name of Object.keys(WINDOWS)) {
  test(`macOS: the button of ${name} follows a full screen that the system starts and ends`, async (t) => {
    const { button, change } = await openWindow(t, name, 'darwin');
    assert.equal(button(), 'Maxsize');
    await change((browserWindow) => browserWindow.setFullScreen(true));
    assert.equal(button(), 'Restore');
    await change((browserWindow) => browserWindow.setFullScreen(false));
    assert.equal(button(), 'Maxsize');
  });

  test(`macOS: the button of ${name} waits until the window has changed`, async (t) => {
    const { browserWindow, button, press, change } = await openWindow(t, name, 'darwin');
    const finishChange = holdChange(browserWindow, ['setFullScreen']);

    for (const [before, after] of [
      ['Maxsize', 'Restore'],
      ['Restore', 'Maxsize'],
    ]) {
      await press();
      assert.equal(button(), before);
      await change(finishChange);
      assert.equal(button(), after);
    }
  });

  test(`macOS: the button of ${name} still fills the screen after the window was only enlarged`, async (t) => {
    const { button, change } = await openWindow(t, name, 'darwin');
    await change((browserWindow) => browserWindow.emit('maximize'));
    assert.equal(button(), 'Maxsize');
  });

  for (const platform of ['win32', 'linux']) {
    test(`${platform}: the button of ${name} changes with the press and with the system`, async (t) => {
      const { browserWindow, button, press, change } = await openWindow(t, name, platform);
      const finishChange = holdChange(browserWindow, ['maximize', 'unmaximize']);

      for (const after of ['Restore', 'Maxsize']) {
        await press();
        assert.equal(button(), after);
        await change(finishChange);
        assert.equal(button(), after);
      }

      await change(() => browserWindow.emit('maximize'));
      assert.equal(button(), 'Restore');
      await change(() => browserWindow.emit('unmaximize'));
      assert.equal(button(), 'Maxsize');
    });
  }
}

for (const platform of ['darwin', 'win32']) {
  test(`${platform}: the main window that was closed maximized shows the button to restore it when it opens again`, async (t) => {
    const stored = { mainWindowState: { bounds: { x: 300, y: 120, width: 1200, height: 800 }, isMaximized: true } };
    const fetch = async () => Response.json({ message: 'ok', data: { token: 'token' } });
    const { app, browserWindow, button, change } = await openWindow(t, 'the main window', platform, { isLoggedIn: false, stored, fetch });
    assert.equal(button(), 'Maxsize');

    await change(async () => {
      await app.loginByHand({ account: 'qa', password: 'password' });
      await app.settle();
    });

    assert.equal(browserWindow.isFilling, true);
    assert.equal(button(), 'Restore');
  });
}

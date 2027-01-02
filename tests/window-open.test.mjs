// What every window of the desktop App has in common: a page without rights, whose links open in the browser.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

async function openWindows(t) {
  const app = await startApp(t);
  return { app, windows: [app.mainWindow, app.authWindow, await app.createPopup('about', 'about', {})] };
}

test('every window isolates its page and turns on no extra features', async (t) => {
  const { windows } = await openWindows(t);

  for (const { options } of windows) {
    const { preload, ...preferences } = options.webPreferences;
    assert.match(preload, /preload\.js$/);
    assert.deepEqual(preferences, { devTools: true, nodeIntegration: false, contextIsolation: true, backgroundThrottling: false });
  }
});

test('a link opens in the browser and never in the App, and other addresses are not handed to the system', async (t) => {
  const { app, windows } = await openWindows(t);
  const web = ['https://ricecall.com/terms', 'http://localhost:3001/', 'HTTPS://RICECALL.COM/'];

  for (const window of windows) {
    app.openedLinks.length = 0;
    for (const url of [...web, 'mailto:user@example.com', 'ricecall://join', 'about:blank', 'not an address', '']) assert.deepEqual(window.openLink(url), { action: 'deny' });
    assert.deepEqual(app.openedLinks, web);
  }
});

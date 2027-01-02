// A window of the desktop App shows only pages of the App, and a page gets only what the App uses.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const EMBED = { isMainFrame: false, requestingUrl: 'https://www.youtube.com/embed/abc' };
const OWN = { isMainFrame: true, requestingUrl: 'app://-/index.html' };

function navigate(window, url) {
  let isStopped = false;
  window.webContents.emit('will-navigate', { url, preventDefault: () => void (isStopped = true) });
  return isStopped ? 'stays' : 'goes';
}

test('the main window, the login window and a popup go only to pages of the App', async (t) => {
  const app = await startApp(t, { isPackaged: true });
  const popup = await app.createPopup('about', 'about', {});

  for (const window of [app.mainWindow, app.authWindow, popup]) {
    for (const url of ['app://-/', 'app://-/auth.html', 'app://-/popup.html?type=about&id=about']) assert.equal(navigate(window, url), 'goes', url);
    for (const url of ['https://example.com/', 'http://localhost:3000/', 'app://other/', 'file:///index.html', 'about:blank', '']) assert.equal(navigate(window, url), 'stays', url);
  }

  assert.deepEqual(app.openedLinks, []);
});

test('in development the pages come from the local server', async (t) => {
  const app = await startApp(t);
  assert.equal(navigate(app.mainWindow, 'http://localhost:3000/auth'), 'goes');
  for (const url of ['http://localhost:3001/', 'https://localhost:3000/', 'https://example.com/']) assert.equal(navigate(app.mainWindow, url), 'stays', url);
});

for (const [who, details, allowed] of [
  ['the App', OWN, ['clipboard-sanitized-write', 'display-capture', 'fullscreen', 'media', 'notifications', 'speaker-selection']],
  ['an embedded page', EMBED, ['clipboard-sanitized-write', 'fullscreen', 'mediaKeySystem']],
]) {
  test(`${who} gets what it uses, and nothing else`, async (t) => {
    const { permissions } = await startApp(t);

    const all = [
      'clipboard-read',
      'clipboard-sanitized-write',
      'display-capture',
      'fullscreen',
      'geolocation',
      'hid',
      'media',
      'mediaKeySystem',
      'midi',
      'notifications',
      'openExternal',
      'serial',
      'speaker-selection',
      'unknown',
      'usb',
    ];

    const asked = all.filter((permission) => {
      let isGranted = null;
      permissions.request({}, permission, (answer) => void (isGranted = answer), details);
      return isGranted;
    });

    assert.deepEqual(asked, allowed);

    assert.deepEqual(
      all.filter((permission) => permissions.check({}, permission, '', details)),
      allowed,
    );
  });
}

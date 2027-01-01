// The small windows are where the user can see them: on the level of the main window, and in front of it when it appears after a login.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const LOGIN = { fetch: async () => Response.json({ message: 'success', data: { token: 'token' } }), isLoggedIn: false };
const FORM = { account: 'account', password: 'password', isAutoLoginEnabled: false };

// Names what the user sees from the front to the back. Whoever is logged in sees the main window.
async function start(t, options = {}) {
  const app = await startApp(t, options);
  app.authWindow.hide();
  if (options.isLoggedIn !== false) app.mainWindow.show();

  const nameOf = ({ webContents }) => {
    const named = { main: app.mainWindow, login: app.authWindow, ...app.popups() };
    return Object.keys(named).find((name) => named[name].webContents === webContents);
  };

  return { ...app, front: () => app.shownWindows().map(nameOf), levels: () => Object.fromEntries(app.windows().map((window) => [nameOf(window), window.isOnTop])) };
}

const switchSetting = (app, isEnabled, window) => app.ipc.emit('set-is-always-on-top', { sender: window.webContents }, isEnabled);

for (const isAlwaysOnTop of [true, false]) {
  test(`with the setting ${isAlwaysOnTop ? 'on' : 'off'} a small window opens on the level of the main window, in front of it`, async (t) => {
    const app = await start(t, { stored: { isAlwaysOnTop } });
    for (const type of ['systemSetting', 'directMessage', 'dialogAlert']) await app.createPopup(type, type, {});
    assert.deepEqual(app.levels(), { main: isAlwaysOnTop, login: false, systemSetting: isAlwaysOnTop, directMessage: isAlwaysOnTop, dialogAlert: isAlwaysOnTop });
    assert.deepEqual(app.front(), ['dialogAlert', 'directMessage', 'systemSetting', 'main']);
    app.mainWindow.show();
    assert.equal(app.front()[0], 'main');
  });
}

test('the setting changes the windows that are open, and leaves the one it was changed in at the front', async (t) => {
  const app = await start(t);
  const settings = await app.createPopup('systemSetting', 'systemSetting', {});
  await app.createPopup('directMessage', 'directMessage', {});
  settings.show();

  for (const isEnabled of [true, false]) {
    switchSetting(app, isEnabled, settings);
    assert.deepEqual(app.levels(), { main: isEnabled, login: false, systemSetting: isEnabled, directMessage: isEnabled });
    assert.deepEqual(app.front(), ['systemSetting', 'directMessage', 'main']);
  }
});

test('the setting leaves a window alone that is closed already', async (t) => {
  const app = await start(t);
  const settings = await app.createPopup('systemSetting', 'systemSetting', {});
  const closed = await app.createPopup('directMessage', 'directMessage', {});
  closed.destroy();
  closed.setAlwaysOnTop = () => assert.fail('The window is gone');
  switchSetting(app, true, settings);
  assert.equal(app.mainWindow.isOnTop, true);
});

for (const [name, options, login] of [
  ['an automatic login', { stored: { isDisclaimerHidden: false, autoLoginToken: 'kept' } }, async () => {}],
  ['a login by hand', { stored: { isDisclaimerHidden: false } }, (app) => app.loginByHand(FORM)],
]) {
  test(`after ${name} the window about RiceCall is in front of the main window, and takes no focus`, async (t) => {
    const app = await start(t, { ...LOGIN, ...options });
    app.popups().aboutUs.focus = () => assert.fail('It must not take the focus');
    await login(app);
    await app.settle();
    assert.deepEqual(app.front(), ['aboutUs', 'main']);
  });
}

test('a window that is ready only after the login comes in front too', async (t) => {
  const app = await start(t, { ...LOGIN, stored: { isDisclaimerHidden: false } });
  const { aboutUs } = app.popups();
  aboutUs.hide();
  await app.loginByHand(FORM);
  assert.deepEqual(app.front(), ['main']);
  aboutUs.emit('ready-to-show');
  assert.deepEqual(app.front(), ['aboutUs', 'main']);
});

test('the main window that is called back from the tray comes in front of the small ones', async (t) => {
  const app = await start(t, { stored: { closeToTray: true } });
  await app.createPopup('directMessage', 'directMessage', {});
  app.mainWindow.close();
  app.app.emit('second-instance', {}, ['RiceCall', 'ricecall://join?serverDisplayId=1']);
  assert.deepEqual(app.front(), ['main', 'directMessage']);
});

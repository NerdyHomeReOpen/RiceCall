// The small windows are where the user can see them: on the level of the main window, and in front of it when it appears after a login.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const LOGIN = { fetch: async () => Response.json({ message: 'success', data: { token: 'token' } }), isLoggedIn: false };
const FORM = { account: 'account', password: 'password', isAutoLoginEnabled: false };

// Names what the user sees from the front to the back. Whoever is logged in sees the main window, and everybody else the login.
async function start(t, options = {}) {
  const app = await startApp(t, options);

  if (options.isLoggedIn !== false) {
    app.authWindow.hide();
    app.mainWindow.show();
  }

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
    assert.deepEqual(app.levels(), { main: isAlwaysOnTop, login: isAlwaysOnTop, systemSetting: isAlwaysOnTop, directMessage: isAlwaysOnTop, dialogAlert: isAlwaysOnTop });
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
    assert.deepEqual(app.levels(), { main: isEnabled, login: isEnabled, systemSetting: isEnabled, directMessage: isEnabled });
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
  await app.tellDrawn(aboutUs);
  assert.deepEqual(app.front(), ['aboutUs', 'main']);
});

test('the main window that is called back from the tray comes in front of the small ones', async (t) => {
  const app = await start(t, { stored: { closeToTray: true } });
  await app.createPopup('directMessage', 'directMessage', {});
  app.mainWindow.close();
  app.app.emit('second-instance', {}, ['RiceCall', 'ricecall://join?serverDisplayId=1']);
  assert.deepEqual(app.front(), ['main', 'directMessage']);
});

test('a notice of a friend calls the App to the front, also from the tray, and the chat that is open already is in front of the main window', async (t) => {
  const app = await start(t, { stored: { closeToTray: true } });
  await app.createPopup('directMessage', 'directMessage', {});
  app.mainWindow.close();
  app.ipc.emit('show-app', {});
  assert.deepEqual(app.front(), ['directMessage', 'main']);
});

for (const isShownInFront of [true, false]) {
  const order = isShownInFront ? 'comes in front of the others' : 'stays where it is among the others';

  // The window about RiceCall is made first, and appears when its page is drawn.
  const startAtLogin = async (t, options) => {
    const app = await start(t, { isLoggedIn: false, isShownInFront, stored: { isDisclaimerHidden: false, isAlwaysOnTop: true }, ...options });
    const { aboutUs } = app.popups();
    aboutUs.hide();
    return { ...app, aboutUs };
  };

  test(`where a window that appears ${order}, the login is in front of the window about RiceCall when the App starts`, async (t) => {
    const app = await startAtLogin(t);
    app.authWindow.focus = () => assert.fail('It must not take the focus');
    assert.deepEqual(app.front(), ['login']);
    await app.tellDrawn(app.aboutUs);
    assert.deepEqual(app.front(), ['login', 'aboutUs']);
    assert.deepEqual(app.levels(), { main: true, login: true, aboutUs: true });
  });

  test(`where a window that appears ${order}, an error of the login stays in front of it when the window about RiceCall appears later`, async (t) => {
    const app = await startAtLogin(t);
    const error = await app.createPopup('dialogError', 'dialogError', {});
    error.hide();
    await app.tellDrawn(error);
    assert.deepEqual(app.front(), ['dialogError', 'login']);
    await app.tellDrawn(app.aboutUs);
    assert.deepEqual(app.front(), ['dialogError', 'login', 'aboutUs']);
  });

  test(`where a window that appears ${order}, a window that is not drawn yet does not appear with the window about RiceCall`, async (t) => {
    const app = await startAtLogin(t);
    const error = await app.createPopup('dialogError', 'dialogError', {});
    error.hide();
    error.moveTop = () => assert.fail('This would show it on macOS');
    await app.tellDrawn(app.aboutUs);
    assert.deepEqual(app.front(), ['login', 'aboutUs']);
  });

  test(`where a window that appears ${order}, the login stays away when the window about RiceCall appears after it`, async (t) => {
    const app = await startAtLogin(t, { ...LOGIN, stored: { isDisclaimerHidden: false, isAlwaysOnTop: true } });
    await app.loginByHand(FORM);
    app.authWindow.moveTop = () => assert.fail('This would show it on macOS');
    await app.tellDrawn(app.aboutUs);
    assert.deepEqual(app.front(), ['aboutUs', 'main']);
  });
}

test('with the setting off the login is not moved when the window about RiceCall appears, since another program can be in front of it', async (t) => {
  const app = await start(t, { isLoggedIn: false, stored: { isDisclaimerHidden: false } });
  const { aboutUs } = app.popups();
  aboutUs.hide();
  app.authWindow.moveTop = () => assert.fail('It would cover the other program');
  await app.tellDrawn(aboutUs);
  assert.deepEqual(app.front(), ['login', 'aboutUs']);
});

test('the window about RiceCall that is opened from the tray is in front of the login', async (t) => {
  const app = await start(t, { isLoggedIn: false, isShownInFront: true, stored: { isAlwaysOnTop: true } });

  app
    .tray()
    .menu.find(({ id }) => id === 'about-ricecall')
    .click();

  await app.settle();
  await app.tellDrawn(app.popups().aboutUs);
  assert.deepEqual(app.front(), ['aboutUs', 'login']);
});

for (const isEnabled of [true, false]) {
  test(`after a logout the login is on the level that the setting asks for, ${isEnabled ? 'on' : 'off'} since the login`, async (t) => {
    const app = await start(t, { stored: { isAlwaysOnTop: !isEnabled } });
    const settings = await app.createPopup('systemSetting', 'systemSetting', {});
    switchSetting(app, isEnabled, settings);
    await app.logout({ code: 'TOKEN_INVALID', status: 401, message: 'message:token-invalid' });
    assert.equal(app.front().at(-1), 'login');
    assert.equal(app.levels().login, isEnabled);
    const error = await app.createPopup('dialogError', 'dialogError', {});
    assert.deepEqual(app.front(), ['dialogError', 'login']);
    assert.equal(error.isOnTop, isEnabled);
  });
}

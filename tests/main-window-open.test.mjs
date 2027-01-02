// How the windows of the desktop App open and come back, and what the settings about updates do.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const MINUTE = 60_000;
const linkTo = (serverDisplayId) => `ricecall://join?serverDisplayId=${serverDisplayId}`;
const openLink = (app, serverDisplayId) => app.app.emit('open-url', { preventDefault: () => {} }, linkTo(serverDisplayId));

// What the page is told when it asks.
function take(app) {
  const event = {};
  app.ipc.emit('take-deep-link', event);
  return event.returnValue;
}

for (const isAlwaysOnTop of [true, false]) {
  test(`the login and the main window open ${isAlwaysOnTop ? 'above all others' : 'like any other'}, as the setting says`, async (t) => {
    const app = await startApp(t, { stored: { isAlwaysOnTop } });
    assert.equal(!!app.mainWindow.options.alwaysOnTop, isAlwaysOnTop);
    assert.equal(!!app.authWindow.options.alwaysOnTop, isAlwaysOnTop);
  });
}

test('the installed App loads each page once', async (t) => {
  const app = await startApp(t, { isPackaged: true });
  await app.settle();
  assert.deepEqual([app.mainWindow.loaded, app.authWindow.loaded], [['app://-'], ['app://-/auth.html']]);
});

// The ways to come back to the App while its window is hidden in the tray.
const WAYS_BACK = {
  'the icon in the Dock': (app) => app.app.emit('activate', {}, false),
  'the icon in the Dock, with a small window still open': (app) => app.app.emit('activate', {}, true),
  'an invitation link on macOS': (app) => app.app.emit('open-url', { preventDefault: () => {} }, linkTo('20000001')),
  'an invitation link on Windows and Linux': (app) => app.app.emit('second-instance', {}, ['RiceCall', linkTo('20000001')]),
};

for (const [name, comeBack] of Object.entries(WAYS_BACK)) {
  test(`${name} shows the main window again`, async (t) => {
    const app = await startApp(t, { stored: { closeToTray: true } });
    app.mainWindow.show();
    app.authWindow.hide();
    app.mainWindow.close();
    assert.equal(app.mainWindow.isShown, false);
    const count = app.windows().length;
    comeBack(app);
    await app.settle();
    assert.deepEqual([app.mainWindow.isShown, app.authWindow.isShown], [true, false]);
    assert.equal(app.windows().length, count);
  });

  test(`${name} shows the login window without a login`, async (t) => {
    const app = await startApp(t, { isLoggedIn: false });
    app.mainWindow.hide();
    app.authWindow.hide();
    comeBack(app);
    await app.settle();
    assert.deepEqual([app.mainWindow.isShown, app.authWindow.isShown], [false, true]);
  });
}

test('the icon in the Dock leaves a main window that is there where it is', async (t) => {
  const app = await startApp(t);
  app.mainWindow.show();
  let shown = 0;
  app.mainWindow.show = () => void shown++;
  app.app.emit('activate', {}, true);
  assert.equal(shown, 0);
});

// The user is in the login window with a small window open, and the answer about the login comes later.
async function startLogin(t, { stored, login = () => {} }) {
  let answer;

  const fetch = (url) =>
    /\/(account|token)\//.test(url) ? new Promise((resolve) => (answer = () => resolve(Response.json({ message: 'ok', data: { token: 'new' } })))) : Promise.resolve(Response.json({}));

  const app = await startApp(t, { isLoggedIn: false, stored, fetch });
  const popup = await app.createPopup('aboutUs', 'aboutUs', {});
  popup.show();
  app.authWindow.show();
  void login(app);
  await app.settle();

  return {
    ...app,
    popup,
    finishLogin: async () => {
      answer();
      await app.settle();
    },
  };
}

const loginByHand = (app) => app.loginByHand({ account: 'ann', password: 'secret', isAutoLoginEnabled: false });

test('after a login by hand the user goes on in the main window, behind the small windows that were open', async (t) => {
  const app = await startLogin(t, { login: loginByHand });
  await app.finishLogin();
  assert.deepEqual([app.mainWindow.isFocused(), app.authWindow.isShown], [true, false]);

  assert.deepEqual(
    app.shownWindows().map(({ webContents }) => webContents),
    [app.popup.webContents, app.mainWindow.webContents],
  );
});

for (const [name, options, goAway] of [
  ['a login by hand, after which the user has gone to another program,', { login: loginByHand }, (app) => app.leaveApp()],
  ['a login by itself', { stored: { autoLoginToken: 'old' } }, () => {}],
]) {
  test(`${name} shows the main window without taking the focus`, async (t) => {
    const app = await startLogin(t, options);
    goAway(app);
    await app.finishLogin();
    assert.deepEqual([app.mainWindow.isShown, app.mainWindow.isFocused(), app.authWindow.isShown], [true, false, false]);
  });
}

// Counts the checks, and lets a test say what they find.
async function openWithUpdates(t) {
  const app = await startApp(t, { stored: { updateCheckInterval: 5 * MINUTE } });
  const { autoUpdater } = globalThis.mainProcessStubs;
  const checks = [];

  autoUpdater.checkForUpdates = async () => {
    checks.push(autoUpdater.autoDownload);
    return null;
  };

  return { ...app, autoUpdater, checks };
}

test('a new time between the checks counts at once', async (t) => {
  const app = await openWithUpdates(t);
  app.ipc.emit('set-is-auto-check-for-updates-enabled', {}, true);
  await app.settle();
  app.checks.length = 0;
  await app.wait(4 * MINUTE);
  assert.equal(app.checks.length, 0);
  app.ipc.emit('set-update-check-interval', {}, MINUTE);
  await app.settle();
  assert.equal(app.checks.length, 0);
  await app.wait(MINUTE);
  const [first] = [app.checks.length];
  await app.wait(MINUTE);
  assert.ok(first > 0 && app.checks.length > first);
});

test('a new time between the checks does not start them when they are off', async (t) => {
  const app = await openWithUpdates(t);
  app.ipc.emit('set-update-check-interval', {}, MINUTE);
  await app.wait(5 * MINUTE);
  assert.equal(app.checks.length, 0);
});

for (const [name, found] of [
  ['nothing to download', null],
  ['a download that failed', { isUpdateAvailable: true, updateInfo: { version: '0.6.0' } }],
]) {
  test(`after a refused version with ${name}, later updates download by themselves again`, async (t) => {
    const app = await openWithUpdates(t);
    app.autoUpdater.checkForUpdates = async () => found;
    app.autoUpdater.downloadUpdate = async () => Promise.reject(new Error('no connection'));
    const refusal = { status: 400, message: 'message:version-too-low' };
    globalThis.mainProcessStubs.socket.emit('connect_error', Object.assign(new Error(refusal.message), { data: refusal }));
    await app.settle();
    assert.equal(app.autoUpdater.autoDownload, true);
  });
}

// The main process keeps an invitation link until the page of a user who is logged in and connected asks for it.
test('the page is told that a link waits, and gets it once', async (t) => {
  const app = await startApp(t);
  const heard = [];
  app.mainWindow.hear = (...message) => void heard.push(message);
  openLink(app, '20000001');
  assert.deepEqual(heard, [['deep-link-waiting']]);
  assert.deepEqual([take(app), take(app)], ['20000001', null]);
});

test('only the last link counts', async (t) => {
  const app = await startApp(t);
  openLink(app, '20000001');
  app.app.emit('second-instance', {}, ['RiceCall', linkTo('20000002')]);
  assert.deepEqual([take(app), take(app)], ['20000002', null]);
});

test('the link that opened the App on Windows and Linux waits for the login', async (t) => {
  const app = await startApp(t, { isLoggedIn: false, args: [linkTo('20000001')] });
  app.login();
  assert.equal(take(app), '20000001');
});

test('a link that nobody has followed is gone after a logout', async (t) => {
  const app = await startApp(t);
  openLink(app, '20000001');
  await app.logout();
  app.login();
  assert.equal(take(app), null);
});

test('an App that is opened with a link while it quits starts anew with that link', async (t) => {
  const app = await startApp(t, { args: [linkTo('20000001')] });
  void app.quitApp();
  app.app.emit('second-instance', {}, ['RiceCall', linkTo('20000002')]);
  assert.deepEqual(app.app.relaunchedWith, { args: [linkTo('20000002')] });
});

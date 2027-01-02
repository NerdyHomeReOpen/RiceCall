// The hot key that calls the main window, in every program, and puts it away again.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

// Starts the App with this key. What the user presses comes a while after the last time, and what a held key repeats at once.
async function start(t, hotKey, options = {}) {
  const app = await startApp(t, { stored: { hotKeyOpenMainWindow: hotKey }, ...options });
  const event = {};
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);

  const press = (sinceLastMs = 1000) => {
    now += sinceLastMs;
    for (const onPress of app.shortcuts.values()) onPress();
  };

  return {
    ...app,
    press,
    change: (key) => app.ipc.emit('set-hot-key-open-main-window', {}, key),
    settings: () => app.ipc.emit('get-system-settings', event) && event.returnValue,
    keys: () => [...app.shortcuts.keys()],
  };
}

test('the saved key is registered by the name that Electron has for it', async (t) => {
  assert.deepEqual((await start(t, 'Ctrl+ArrowUp')).keys(), ['Ctrl+Up']);
});

test('a saved key that every program needs counts as not set', async (t) => {
  const app = await start(t, 'v');
  assert.deepEqual([app.keys(), app.settings().hotKeyOpenMainWindow], [[], '']);
});

test('the key brings the main window to the front, and puts it away when it is there', async (t) => {
  const app = await start(t, 'F1');
  app.authWindow.hide();
  app.mainWindow.show();
  const popup = await app.createPopup('directMessage', 'directMessage', {});
  popup.show();

  for (let i = 0; i < 2; i++) {
    app.press();
    assert.equal(app.shownWindows()[0].webContents, app.mainWindow.webContents);
    assert.equal(app.mainWindow.isFocused(), true);
    app.press();
    assert.deepEqual([app.mainWindow.isMinimized(), app.mainWindow.isVisible()], [true, false]);
  }
});

test('the key that is held, which Windows repeats, counts once', async (t) => {
  const app = await start(t, 'F1');
  app.mainWindow.hide();

  for (const sinceLastMs of [1000, 500, ...Array(30).fill(33)]) {
    app.press(sinceLastMs);
    assert.deepEqual([app.mainWindow.isVisible(), app.mainWindow.isMinimized()], [true, false]);
  }

  app.press();
  assert.equal(app.mainWindow.isMinimized(), true);
});

test('the key calls the main window back from the tray', async (t) => {
  const app = await start(t, 'F1', { stored: { hotKeyOpenMainWindow: 'F1', closeToTray: true } });
  app.mainWindow.show();
  app.mainWindow.close();
  assert.equal(app.mainWindow.isVisible(), false);
  app.press();
  assert.deepEqual([app.mainWindow.isVisible(), app.mainWindow.isMinimized()], [true, false]);
});

for (const [name, options, leave] of [
  ['before the login', { isLoggedIn: false }, async () => {}],
  ['after a logout', {}, async (app) => void (app.mainWindow.show(), await app.logout())],
]) {
  test(`${name} the key brings the login to the front, and the main window stays away`, async (t) => {
    const app = await start(t, 'F1', options);
    await leave(app);

    for (let i = 0; i < 2; i++) {
      app.press();
      assert.equal(app.authWindow.isFocused(), true);

      assert.deepEqual(
        app.shownWindows().map(({ webContents }) => webContents),
        [app.authWindow.webContents],
      );
    }
  });
}

test('a new key takes the place of the old one, and without one every key is free', async (t) => {
  const app = await start(t, 'F1');

  for (const [hotKey, keys] of [
    ['Ctrl+k', ['Ctrl+k']],
    ['Ctrl+k', ['Ctrl+k']],
    ['', []],
    ['F2', ['F2']],
  ]) {
    app.change(hotKey);
    assert.deepEqual(app.keys(), keys);
  }

  app.mainWindow.hide();
  app.press();
  assert.equal(app.mainWindow.isVisible(), true);
});

for (const [name, hotKey] of [
  ['another program has', 'F1'],
  ['Electron does not know', 'Ctrl+é'],
]) {
  test(`a key that ${name} leaves one line in the log, and the App starts without it`, async (t) => {
    const app = await start(t, hotKey, { takenShortcuts: ['F1'] });
    const lines = () => console.warn.mock.calls.map(({ arguments: [line] }) => line).filter((line) => line.includes(hotKey));
    assert.equal(lines().length, 1);
    assert.deepEqual([app.keys(), Object.keys(app.popups()).filter((id) => id !== 'aboutUs')], [[], []]);
    app.change('F2');
    assert.deepEqual(app.keys(), ['F2']);
  });
}

test('the App gives the key back as soon as it quits', async (t) => {
  const app = await start(t, 'F1', { server: 'silent' });
  assert.deepEqual(app.keys(), ['F1']);
  void app.quitApp();
  assert.deepEqual(app.keys(), []);
});

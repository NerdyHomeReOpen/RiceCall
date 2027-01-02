import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const SCREEN = { x: 0, y: 0, width: 1920, height: 1040 };
const SECOND_SCREEN = { x: 1920, y: 0, width: 1600, height: 860 };
const SAVE_DELAY_MS = 500;

const usePlatform = (t, platform) => {
  const { value } = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { value: platform, configurable: true });
  t.after(() => Object.defineProperty(process, 'platform', { value, configurable: true }));
};

// The user logs in, and the main window takes the place of the login window.
async function openMainWindow(t, stored, { workAreas = [SCREEN], pixelRatio = 1 } = {}) {
  t.mock.timers.reset();
  const app = await startApp(t, { isLoggedIn: false, stored, workAreas, pixelRatio, fetch: async () => Response.json({ message: 'ok', data: { token: 'token' } }) });
  await app.loginByHand({ account: 'qa', password: 'password' });
  await app.settle();
  assert.equal(app.mainWindow.isShown, true);
  return app;
}

// What the settings file holds after the App has quit.
async function quit(app) {
  const isQuit = app.quitApp();
  await app.wait(2000);
  await isQuit;
  return { mainWindowState: app.stored('mainWindowState') };
}

const placeOf = ({ mainWindow }) => mainWindow.getNormalBounds();

test('the main window opens at 900 x 620 the first time and cannot get smaller than 806 x 606', async (t) => {
  const { mainWindow } = await openMainWindow(t);
  const { width, height, x, y, minWidth, minHeight } = mainWindow.options;
  assert.deepEqual({ width, height, x, y, minWidth, minHeight }, { width: 900, height: 620, x: undefined, y: undefined, minWidth: 806, minHeight: 606 });
  assert.equal(mainWindow.isFilling, false);
});

test('the main window opens again where it was left', async (t) => {
  const place = { x: 300, y: 120, width: 1200, height: 800 };
  const app = await openMainWindow(t);
  app.mainWindow.drag(place);
  assert.deepEqual(placeOf(await openMainWindow(t, await quit(app))), place);
});

test('a move is saved a moment later, so a crash does not lose it', async (t) => {
  const app = await openMainWindow(t);
  app.mainWindow.drag({ x: 40, y: 50 });
  assert.equal(app.stored('mainWindowState'), null);
  await app.wait(SAVE_DELAY_MS);
  assert.deepEqual(app.stored('mainWindowState'), { bounds: { x: 40, y: 50, width: 900, height: 620 }, workArea: SCREEN, isMaximized: false });
});

test('neither a minimized nor a hidden window changes what is remembered', async (t) => {
  const place = { x: 300, y: 120, width: 1200, height: 800 };
  const app = await openMainWindow(t);
  app.mainWindow.drag(place);
  app.mainWindow.minimize();
  app.mainWindow.isIconic = false;
  app.mainWindow.hide();
  app.mainWindow.drag({ x: 0, y: 0 });
  assert.deepEqual((await quit(app)).mainWindowState, { bounds: place, workArea: SCREEN, isMaximized: false });
});

// The button in the header maximizes on Windows and Linux and fills the screen on macOS.
for (const platform of ['win32', 'darwin']) {
  test(`${platform}: a maximized main window opens maximized and goes back to its size from before`, async (t) => {
    usePlatform(t, platform);
    const place = { x: 300, y: 120, width: 1200, height: 800 };
    const press = (app, button) => app.ipc.emit(`window-control-${button}`, { sender: app.mainWindow.webContents });

    const isMaximizedFor = (app) => {
      const event = { sender: app.mainWindow.webContents };
      app.ipc.emit('get-is-window-maximized', event);
      return event.returnValue;
    };

    const first = await openMainWindow(t);
    first.mainWindow.drag(place);
    press(first, 'maximize');
    const second = await openMainWindow(t, await quit(first));
    assert.equal(second.mainWindow.isFilling, true);
    assert.deepEqual(placeOf(second), place);

    // The header appears after the window is maximized, so it asks which of the two buttons to show.
    assert.equal(isMaximizedFor(second), true);

    press(second, 'unmaximize');
    assert.equal(isMaximizedFor(second), false);
    const third = await openMainWindow(t, await quit(second));
    assert.equal(third.mainWindow.isFilling, false);
    assert.deepEqual(placeOf(third), place);
  });
}

test('a maximized main window is maximized again when showing it undoes that', async (t) => {
  usePlatform(t, 'win32');
  const app = await openMainWindow(t, { mainWindowState: { bounds: { x: 0, y: 0, width: 900, height: 620 }, isMaximized: true } });
  app.mainWindow.close();

  const show = () => {
    app.mainWindow.isShown = true;
    app.mainWindow.unmaximize();
  };

  Object.assign(app.mainWindow, { show, showInactive: show });
  app.app.emit('second-instance', {}, ['--profile=default']);
  assert.equal(app.mainWindow.isFilling, true);
});

const PLACES = [
  { name: 'on a second screen', saved: { x: 2000, y: 60, width: 900, height: 620 }, workAreas: [SCREEN, SECOND_SCREEN] },
  { name: 'on a second screen with another scale', saved: { x: 2000, y: 60, width: 900, height: 620 }, workAreas: [SCREEN, { ...SECOND_SCREEN, scale: 1.5 }] },
  { name: 'partly past the edge', saved: { x: 1500, y: 60, width: 900, height: 620 } },
  { name: 'snapped to half of the screen, where Windows counts its invisible border', saved: { x: -7, y: 0, width: 974, height: 1047 } },
  { name: 'on a screen that is gone', saved: { x: 2000, y: 60, width: 900, height: 620 }, expected: { x: 1020, y: 60, width: 900, height: 620 } },
  { name: 'on a screen that was above', saved: { x: 100, y: -900, width: 900, height: 620 }, expected: { x: 100, y: 0, width: 900, height: 620 } },
  { name: 'below the screen', saved: { x: 100, y: 1030, width: 900, height: 620 }, expected: { x: 100, y: 420, width: 900, height: 620 } },
  { name: 'with only a sliver on the screen', saved: { x: 1900, y: 60, width: 900, height: 620 }, expected: { x: 1020, y: 60, width: 900, height: 620 } },
  {
    name: 'larger than the screen is now',
    saved: { x: 100, y: 50, width: 1800, height: 1000 },
    workAreas: [{ x: 0, y: 25, width: 1366, height: 700 }],
    expected: { x: 0, y: 25, width: 1366, height: 700 },
  },
  {
    name: 'on a screen smaller than the smallest size',
    saved: { x: 100, y: 50, width: 900, height: 620 },
    workAreas: [{ x: 0, y: 25, width: 800, height: 575 }],
    expected: { x: 0, y: 25, width: 806, height: 606 },
  },
];

for (const { name, saved, workAreas, expected = saved } of PLACES) {
  test(`a main window that was left ${name} opens where it can be seen`, async (t) => {
    const app = await openMainWindow(t, { mainWindowState: { bounds: saved, isMaximized: false } }, { workAreas });
    assert.deepEqual(placeOf(app), expected);
  });
}

for (const pixelRatio of [1, 1.25, 1.5, 1.75, 2.25]) {
  const percent = `${pixelRatio * 100}%`;

  // In pixels. No edge of it is a whole number of units unless the screen is at 100%.
  const place = { x: 554, y: 247, width: Math.ceil(900 * pixelRatio) + 3, height: Math.ceil(620 * pixelRatio) + 3 };

  // Windows reports the bounds once more when it shows the window, without the user having done anything.
  const start = async (t, stored) => {
    const app = await openMainWindow(t, stored, { pixelRatio });
    app.mainWindow.reportBounds();
    return app;
  };

  test(`at ${percent} a window that nobody touches opens the same five times`, async (t) => {
    let app = await start(t);
    const first = app.mainWindow.pixels;

    for (let i = 0; i < 5; i++) {
      app = await start(t, await quit(app));
      assert.deepEqual(app.mainWindow.pixels, first);
    }
  });

  test(`at ${percent} a window that was moved and resized once opens the same five times`, async (t) => {
    let app = await start(t);
    app.mainWindow.dragToPixels(place);
    const saved = await quit(app);
    const opened = [];

    for (let i = 0; i < 5; i++) {
      app = await start(t, saved);
      opened.push(app.mainWindow.pixels);
      assert.deepEqual(await quit(app), saved);
    }

    // A place that is no whole number of units cannot be asked for exactly.
    for (const pixels of opened) {
      assert.deepEqual(pixels, opened[0]);
      for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(pixels[key] - place[key]) < 2 * pixelRatio + 1, `${key}: ${pixels[key]}`);
    }

    if (pixelRatio === 1) assert.deepEqual(opened[0], place);
  });

  test(`at ${percent} a window that is maximized and restored after each start goes back to the same size`, async (t) => {
    usePlatform(t, 'win32');
    let app = await start(t);
    app.mainWindow.dragToPixels(place);
    app = await start(t, await quit(app));
    const first = app.mainWindow.pixels;

    for (let i = 0; i < 3; i++) {
      app.mainWindow.maximize();
      app = await start(t, await quit(app));
      assert.equal(app.mainWindow.isFilling, true);
      app.mainWindow.unmaximize();
      assert.deepEqual(app.mainWindow.pixels, first);
      app = await start(t, await quit(app));
      assert.deepEqual([app.mainWindow.isFilling, app.mainWindow.pixels], [false, first]);
    }
  });

  test(`at ${percent} a change after a start is saved, also one of a single pixel, and so is the way back`, async (t) => {
    const app = await start(t, { mainWindowState: { bounds: { x: 100, y: 100, width: 900, height: 620 }, isMaximized: false } });
    const { pixels } = app.mainWindow;
    app.mainWindow.dragToPixels({ ...pixels, x: pixels.x - 1 });
    await app.wait(SAVE_DELAY_MS);
    assert.equal(app.stored('mainWindowState').bounds.x, 99);
    app.mainWindow.dragToPixels(pixels);
    assert.deepEqual((await quit(app)).mainWindowState.bounds, { x: 100, y: 100, width: 900, height: 620 });
  });
}

test('a window that had to come onto another screen goes back when its own is there again', async (t) => {
  const saved = { mainWindowState: { bounds: { x: 2000, y: 60, width: 900, height: 620 }, isMaximized: false } };
  const moved = await openMainWindow(t, saved);
  assert.equal(placeOf(moved).x, 1020);
  moved.mainWindow.reportBounds();
  assert.equal(placeOf(await openMainWindow(t, await quit(moved), { workAreas: [SCREEN, SECOND_SCREEN] })).x, 2000);
});

// The same screen after the scale was set from 100 to 150%.
const ENLARGED_SCREEN = { x: 0, y: 0, width: 1280, height: 680 };

for (const [name, place, expected] of [
  ['at the bottom', { x: 300, y: 400, width: 900, height: 620 }, { x: 300, y: 60, width: 900, height: 620 }],
  ['partly past the edge', { x: 1000, y: 30, width: 900, height: 620 }, { x: 380, y: 30, width: 900, height: 620 }],
  ['where it still fits', { x: 100, y: 40, width: 900, height: 620 }, { x: 100, y: 40, width: 900, height: 620 }],
]) {
  test(`a main window that was left ${name} is inside the screen after its scale has changed, and back in its place after the change is undone`, async (t) => {
    const app = await openMainWindow(t);
    app.mainWindow.drag(place);
    const moved = await openMainWindow(t, await quit(app), { workAreas: [ENLARGED_SCREEN] });
    assert.deepEqual(placeOf(moved), expected);
    moved.mainWindow.reportBounds();
    const again = await openMainWindow(t, await quit(moved), { workAreas: [ENLARGED_SCREEN] });
    assert.deepEqual(placeOf(again), expected);
    again.mainWindow.reportBounds();
    assert.deepEqual(placeOf(await openMainWindow(t, await quit(again))), place);
  });
}

test('a main window that the user drags past the edge of the changed screen stays there', async (t) => {
  const place = { x: 800, y: 300, width: 900, height: 620 };
  const first = await openMainWindow(t);
  first.mainWindow.drag({ x: 300, y: 400 });
  const second = await openMainWindow(t, await quit(first), { workAreas: [ENLARGED_SCREEN] });
  second.mainWindow.drag(place);
  assert.deepEqual(placeOf(await openMainWindow(t, await quit(second), { workAreas: [ENLARGED_SCREEN] })), place);
});

// A small window appears with its title bar and its layout, and not as a white box before they are drawn.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

// Opens a window that is not on the screen yet, and notes what is done with it.
async function open(t, type = 'userInfo', { shouldForce, app } = {}) {
  app ??= await startApp(t);
  const window = await app.createPopup(type, type, {}, shouldForce);
  const steps = [];
  window.hide();

  for (const method of ['show', 'showInactive', 'focus', 'flashFrame', 'restore']) {
    window[method] = () => {
      steps.push(method);
      if (method.startsWith('show')) window.isShown = true;
    };
  }

  return { app, window, steps };
}

test('a window that could be shown but has drawn nothing yet stays away', async (t) => {
  const { app, window, steps } = await open(t);
  window.emit('ready-to-show');
  await app.wait(1_999);
  assert.deepEqual(steps, []);
  await app.tellDrawn(window);
  assert.deepEqual(steps, ['showInactive', 'flashFrame']);
});

test('a window that never says so appears after two seconds all the same, once', async (t) => {
  const { app, window, steps } = await open(t);
  await app.wait(2_000);
  assert.deepEqual(steps, ['showInactive', 'flashFrame']);
  await app.tellDrawn(window);
  await app.wait(10_000);
  assert.deepEqual(steps, ['showInactive', 'flashFrame']);
});

test('a window that is closed before it was drawn is left alone', async (t) => {
  const { app, window, steps } = await open(t);
  window.destroy();
  await app.tellDrawn(window);
  await app.wait(2_000);
  assert.deepEqual(steps, []);
});

test('only the window that was drawn appears', async (t) => {
  const first = await open(t, 'userInfo');
  const second = await open(t, 'systemSetting', { app: first.app });
  await first.app.tellDrawn(second.window);
  assert.deepEqual([first.steps, second.steps], [[], ['showInactive', 'flashFrame']]);
});

test('a window that is asked for again before it was drawn does not appear earlier', async (t) => {
  const { app, window, steps } = await open(t, 'directMessage');

  // A message for the chat, and the user who opens it meanwhile.
  await app.createPopup('directMessage', 'directMessage', {}, false);

  app.ipc.emit('open-popup', {}, 'directMessage', 'directMessage', {}, false);
  await app.settle();
  assert.deepEqual(steps, []);
  await app.tellDrawn(window);
  assert.equal(steps.at(-1), 'show');
  assert.equal(app.windows().filter((other) => other.webContents === window.webContents).length, 1);
});

test('a window that is there already comes forward at once', async (t) => {
  const { app, window, steps } = await open(t, 'directMessage');
  await app.tellDrawn(window);
  steps.length = 0;
  await app.createPopup('directMessage', 'directMessage', {}, false);
  await app.settle();
  assert.deepEqual(steps, ['showInactive', 'flashFrame']);
  steps.length = 0;
  app.ipc.emit('open-popup', {}, 'directMessage', 'directMessage', {}, false);
  await app.settle();
  assert.deepEqual(steps, ['show']);
});

test('the window from the tray takes the focus after it has appeared', async (t) => {
  const app = await startApp(t);

  app
    .tray()
    .menu.find(({ id }) => id === 'about-ricecall')
    .click();

  await app.settle();
  const window = app.popups().aboutUs;
  const steps = [];
  for (const method of ['showInactive', 'focus', 'flashFrame']) window[method] = () => void steps.push(method);
  await app.tellDrawn(window);
  assert.deepEqual(steps, ['showInactive', 'flashFrame', 'focus']);
});

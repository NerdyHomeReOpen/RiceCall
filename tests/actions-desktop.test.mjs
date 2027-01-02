// The windows of the desktop App are pages of their own, so what they share is in the main process: the actions that wait for an answer, and the questions between them.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { prepareWindows } from './desktop-window-stubs.mjs';
import { startApp } from './main-process-stubs.mjs';

const connect = await prepareWindows();
const DONE = { ok: true, data: null };
const KICK = ['kickUserFromChannel', { userId: 'a', serverId: 's', channelId: 'c' }];

// The main window, and what Main Service gets from the App, each with the function that answers it.
async function start(t) {
  const app = await startApp(t);
  const got = [];
  globalThis.mainProcessStubs.socket.on(KICK[0], (payload, answer) => void got.push({ payload, answer }));
  return { app, got, main: await connect(app, app.mainWindow) };
}

test('two windows that ask for the same send it once, and both hear the answer', async (t) => {
  const { app, got, main } = await start(t);
  const other = await connect(app, await app.createPopup('channelSetting', 'channelSetting', {}));
  const results = Promise.all([main, other].map(({ ipc }) => ipc.socket.send(...KICK)));
  await app.settle();

  assert.deepEqual(
    got.map(({ payload }) => payload),
    [KICK[1]],
  );

  got[0].answer(DONE);
  assert.deepEqual(await results, [DONE, DONE]);
});

test('a refusal is explained once, although two windows wait for the answer', async (t) => {
  const { app, got, main } = await start(t);
  const other = await connect(app, await app.createPopup('channelSetting', 'channelSetting', {}));
  const results = Promise.all([main, other].map(({ ipc }) => ipc.socket.send(...KICK)));
  await app.settle();
  got[0].answer({ ok: false, error: { status: 403, message: 'message:permission-denied' } });
  await results;
  await app.settle();

  assert.deepEqual(
    app.windows().flatMap(({ loaded }) => loaded.filter((url) => /type=dialog/.test(url)).map((url) => url.match(/type=(\w+)/)[1])),
    ['dialogError'],
  );
});

test('a question stays open while nobody answers what it does, and is closed once somebody does', async (t) => {
  const { app, got, main } = await start(t);
  main.actions.openAlertDialog('sure', {}, () => main.ipc.socket.send(...KICK));
  await app.settle();
  const window = app.popups().dialogAlert;
  const dialog = await connect(app, window);
  const first = dialog.ipc.popup.submit('dialogAlert');
  await app.settle();
  assert.equal(got.length, 1);
  await app.wait(10_000);
  assert.equal(await first, false);
  const second = dialog.ipc.popup.submit('dialogAlert');
  await app.settle();
  assert.equal(got.length, 2);
  got[1].answer(DONE);
  assert.equal(await second, true);
});

test('a question whose window that asked is gone can still be closed', async (t) => {
  const { app } = await start(t);
  const window = await app.createPopup('channelSetting', 'channelSetting', {});
  const asker = await connect(app, window);
  asker.actions.openAlertDialog('sure', {}, () => asker.ipc.socket.send(...KICK));
  await app.settle();
  const dialog = await connect(app, app.popups().dialogAlert);
  const submitted = dialog.ipc.popup.submit('dialogAlert');
  await app.settle();
  window.webContents.emit('destroyed');
  assert.equal(await submitted, true);
});

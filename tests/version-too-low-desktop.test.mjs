import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const REFUSED = { status: 400, message: 'message:version-too-low' };

async function refuseConnection(t, newestVersion) {
  const app = await startApp(t);
  const { autoUpdater, socket } = globalThis.mainProcessStubs;
  autoUpdater.checkForUpdates = async () => (newestVersion ? { isUpdateAvailable: true, updateInfo: { version: newestVersion } } : null);
  autoUpdater.downloadUpdate = () => new Promise(() => {});
  socket.emit('connect_error', Object.assign(new Error(REFUSED.message), { data: REFUSED }));
  await app.settle();
  return app;
}

const initialData = (app, id) => {
  const event = {};
  app.ipc.emit(`get-initial-data?id=${id}`, event);
  return event.returnValue;
};

const isOpen = (app, id) => !!app.popups()[id] && !app.popups()[id].isDestroyed();

test('a desktop App refused for its version downloads the newest one', async (t) => {
  const app = await refuseConnection(t, '0.6.0');
  const event = {};
  app.ipc.emit('app-update-get-state', event);
  assert.deepEqual([event.returnValue.status, event.returnValue.version], ['downloading', '0.6.0']);
  assert.deepEqual([isOpen(app, 'appUpdate'), isOpen(app, 'dialogAlert')], [true, false]);
});

test('a desktop App refused for its version links to the website when there is nothing to download', async (t) => {
  const app = await refuseConnection(t, null);
  assert.deepEqual([isOpen(app, 'appUpdate'), isOpen(app, 'dialogAlert')], [false, true]);
  assert.equal(initialData(app, 'dialogAlert').message, 'message:version-too-low');
});

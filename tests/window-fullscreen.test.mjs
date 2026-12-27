import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

function setPlatform(platform) {
  Object.defineProperty(process, 'platform', { value: platform, configurable: true });
}

test('macOS full-screen state drives the maximize button and other platforms are unchanged', async (t) => {
  const originalPlatform = process.platform;
  setPlatform('darwin');
  const { mainWindow, ipc } = await startApp(t);
  t.after(() => setPlatform(originalPlatform));

  const sent = [];
  mainWindow.webContents.send = (channel) => sent.push(channel);
  let fullScreen = null;
  mainWindow.setFullScreen = (value) => {
    fullScreen = value;
  };
  let maximized = null;
  mainWindow.maximize = () => {
    maximized = true;
  };
  mainWindow.unmaximize = () => {
    maximized = false;
  };
  mainWindow.isMaximized = () => false;
  mainWindow.isFullScreen = () => true;

  ipc.emit('window-control-maximize', { sender: mainWindow.webContents });
  assert.equal(fullScreen, true);
  assert.deepEqual(sent, []);

  mainWindow.emit('enter-full-screen');
  assert.deepEqual(sent, ['maximize']);

  ipc.emit('window-control-unmaximize', { sender: mainWindow.webContents });
  assert.equal(fullScreen, false);
  assert.deepEqual(sent, ['maximize']);

  mainWindow.emit('leave-full-screen');
  assert.deepEqual(sent, ['maximize', 'unmaximize']);

  sent.length = 0;
  mainWindow.webContents.emit('did-finish-load');
  assert.deepEqual(sent, ['maximize']);

  setPlatform('linux');
  sent.length = 0;
  ipc.emit('window-control-maximize', { sender: mainWindow.webContents });
  assert.equal(maximized, true);
  assert.deepEqual(sent, ['maximize']);

  ipc.emit('window-control-unmaximize', { sender: mainWindow.webContents });
  assert.equal(maximized, false);
  assert.deepEqual(sent, ['maximize', 'unmaximize']);
});

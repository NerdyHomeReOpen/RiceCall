// The main process hands the changes of the main window on to the small windows, and keeps everything for one that opens later.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

async function openWindows(t) {
  const app = await startApp(t);
  const heard = [];
  const windows = { main: app.mainWindow, login: app.authWindow, first: await app.createPopup('userInfo', 'first', {}), second: await app.createPopup('userInfo', 'second', {}) };
  for (const [name, { webContents }] of Object.entries(windows)) webContents.send = (channel, data) => void (channel === 'store-state' && heard.push([name, data]));
  const event = {};
  return { heard, change: (changes) => app.ipc.emit('sync-store-state', { sender: app.mainWindow.webContents }, changes), all: () => app.ipc.emit('get-store-state', event) && event.returnValue };
}

test('only the small windows hear of a change, and only what has changed', async (t) => {
  const { heard, change } = await openWindows(t);
  change({ friends: ['ann'], channels: ['a'] });
  heard.length = 0;
  change({ channels: ['a', 'b'] });

  assert.deepEqual(heard, [
    ['first', { channels: ['a', 'b'] }],
    ['second', { channels: ['a', 'b'] }],
  ]);
});

test('a window that opens later gets everything at once', async (t) => {
  const { change, all } = await openWindows(t);
  assert.equal(all(), null);
  change({ friends: ['ann'], channels: ['a'] });
  change({ channels: ['a', 'b'] });
  change({ friends: [] });
  assert.deepEqual(all(), { friends: [], channels: ['a', 'b'] });
});

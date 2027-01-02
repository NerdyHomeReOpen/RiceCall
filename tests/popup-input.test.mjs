// The page of the main window finds out whether the user is idle, and a small window of the desktop App has a page of its own.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

test('the main window hears of the input in a small window, once a second', async (t) => {
  const app = await startApp(t);
  const popup = await app.createPopup('directMessage', 'directMessage', {});
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const told = () => app.mainWindow.sent.filter((channel) => channel === 'popup-input').length;
  for (let i = 0; i < 5; i++) popup.webContents.emit('input-event', {}, { type: 'mouseMove' });
  assert.equal(told(), 1);
  now += 1_000;
  popup.webContents.emit('input-event', {}, { type: 'keyDown' });
  assert.equal(told(), 2);
});

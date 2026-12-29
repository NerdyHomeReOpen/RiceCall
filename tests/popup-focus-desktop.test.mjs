import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

// How a new window comes up: `show` takes the keyboard, `showInactive` leaves it where it is.
async function openWindow(t, type) {
  const app = await startApp(t);
  const popup = await app.createPopup(type, type);
  const shownBy = [];
  for (const method of ['show', 'showInactive']) popup[method] = () => void shownBy.push(method);
  popup.emit('ready-to-show');
  return shownBy;
}

test('the window that asks for the password of a channel takes the keyboard, so that the password can be typed at once', async (t) => {
  assert.deepEqual(await openWindow(t, 'channelPassword'), ['show']);
});

test('any other window leaves the keyboard where it is', async (t) => {
  assert.deepEqual(await openWindow(t, 'serverAnnouncement'), ['showInactive']);
});

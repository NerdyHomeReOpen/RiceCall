import assert from 'node:assert/strict';
import { test } from 'node:test';
import i18next from 'i18next';

import { document } from './dom-stubs.mjs';
import { calls, openWindow } from './window-stubs.mjs';

const { connectChannel } = await import('@/actions');

await i18next.init({ lng: 'cimode' });

const FIELD = 'channel-password';
const openPassword = (t) => openWindow(t, 'channelPassword', { channelName: 'Quiet room' });

test('the window says which channel needs the password', async (t) => {
  const window = await openPassword(t);
  assert.match(window.text(), /please-enter-password-to-join.*channel-name.*Quiet room.*please-enter-the-channel-password/);
});

test('the cursor is in the field from the start', async (t) => {
  const window = await openPassword(t);
  assert.ok(window.field(FIELD));
  assert.ok(document.activeElement === window.field(FIELD));
});

test('Enter does the same as the button', async (t) => {
  const window = await openPassword(t);
  await window.write(FIELD, '1234');
  await window.press(FIELD, 'a');
  assert.equal(calls.submitted.length, 0, 'another key');
  await window.press(FIELD, 'Enter', { isComposing: true });
  assert.equal(calls.submitted.length, 0, 'an Enter that picks a word of an input method');
  await window.press(FIELD, 'Enter');
  assert.deepEqual(calls.submitted, [['channelPassword', '1234']]);
  assert.equal(calls.closed.length, 1);
});

for (const [name, channel, expected] of [
  ['a channel', { channelId: 'channel', name: 'Quiet room', isLobby: false }, 'Quiet room'],
  ['the lobby', { channelId: 'lobby', name: 'a name of the database', isLobby: true }, 'lobby'],
]) {
  test(`the name of ${name} with a password goes to the window`, () => {
    for (const list of Object.values(calls)) list.length = 0;
    connectChannel('server', channel, true);
    assert.deepEqual(calls.opened, ['channelPassword']);
    assert.deepEqual(calls.openedWith, [{ channelName: expected }]);
    assert.equal(calls.sent.length, 0);
  });
}

test('a channel without a password is entered at once', () => {
  for (const list of Object.values(calls)) list.length = 0;
  connectChannel('server', { channelId: 'channel', name: 'Room', isLobby: false }, false);
  assert.equal(calls.opened.length, 0);
  assert.deepEqual(calls.sent, [['connectChannel', { serverId: 'server', channelId: 'channel' }]]);
});

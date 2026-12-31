// After a break of more than a minute Main Service has taken the user out of the group. The App takes them back to where they were.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openApp } from './server-loading-stubs.mjs';

const { setServers, setUser, store } = await import('@/store');
const { getDefaultChannel, getDefaultServer, getDefaultUser } = await import('@/utils/default');
const { Permission } = await import('@/types');
const HOME = { currentServerId: 'server', currentChannelId: 'channel' };
const OUT = { currentServerId: null, currentChannelId: null };
const LOBBY = { currentServerId: 'server', currentChannelId: 'lobby' };

// The user is in the channel, unless `place` says otherwise. `channel` is what Main Service has of it when they come back.
async function open(t, { place = HOME, channel = {}, level = Permission.Guest } = {}) {
  const user = getDefaultUser({ userId: 'me', globalPermissionLevel: 1, ...place });
  const found = channel && getDefaultChannel({ channelId: 'channel', serverId: 'server', ...channel });
  const servers = [getDefaultServer({ serverId: 'server', properties: { ...getDefaultServer().properties, serverPermissionLevel: level } })];
  const app = await openApp(t, { fetchMyUser: async () => ({ ok: true, data: user }), fetchChannel: async () => ({ ok: true, data: found }), fetchServers: async () => ({ ok: true, data: servers }) });
  store.dispatch(setUser(user));
  store.dispatch(setServers(servers));
  const update = (change) => app.receive('userUpdate', { targetId: 'me', update: change });

  return {
    ...app,
    update,
    lose: () => app.receive('disconnect', 'transport close'),
    comeBack: async (change) => {
      await app.receive('connect', null);
      await update(change);
    },
    moves: () => app.sent.filter(([event]) => event.startsWith('connect')),
  };
}

const TO_SERVER = ['connectServer', { serverId: 'server' }];
const TO_CHANNEL = ['connectChannel', { serverId: 'server', channelId: 'channel' }];

test('the user is taken back to the group and to the channel', async (t) => {
  const app = await open(t);
  await app.lose();
  await app.comeBack(OUT);
  assert.deepEqual(app.moves(), [TO_SERVER]);
  await app.update(LOBBY);
  await app.wait(0);
  assert.deepEqual(app.moves(), [TO_SERVER, TO_CHANNEL]);
});

// Main Service names no group to somebody who is still in it.
for (const [name, updates] of [
  ['stays', []],
  ['leaves or is removed', [OUT]],
  ['goes to another group and leaves it', [{ currentServerId: 'other', currentChannelId: 'room' }, OUT]],
]) {
  test(`after a short break somebody who ${name} is not taken back`, async (t) => {
    const app = await open(t);
    await app.lose();
    await app.comeBack({ status: 'online' });
    for (const update of updates) await app.update(update);
    await app.wait(0);
    assert.deepEqual(app.moves(), []);
  });
}

for (const [name, options, isTakenBack] of [
  ['a channel that is gone', { channel: null }, false],
  ['a channel that needs a password', { channel: { visibility: 'private' } }, false],
  ['a channel with a password, for somebody who needs none', { channel: { visibility: 'private' }, level: Permission.ServerAdmin }, true],
]) {
  test(`${name}: the user is taken back to ${isTakenBack ? 'it' : 'the group only'}`, async (t) => {
    const app = await open(t, options);
    await app.lose();
    await app.comeBack(OUT);
    await app.update(LOBBY);
    await app.wait(0);
    assert.deepEqual(app.moves(), isTakenBack ? [TO_SERVER, TO_CHANNEL] : [TO_SERVER]);
  });
}

test('somebody who left or was removed before the break stays outside', async (t) => {
  const app = await open(t);
  await app.update(OUT);
  await app.lose();
  await app.comeBack(OUT);
  assert.deepEqual(app.moves(), []);
});

test('when the system says that the network is back, the connection is tried again at once', async (t) => {
  const listeners = {};
  t.mock.method(window, 'addEventListener', (type, listener) => void (listeners[type] = listener));
  let tries = 0;
  await openApp(t, { retrySocket: () => void tries++ });
  assert.equal(tries, 0);
  listeners.online();
  assert.equal(tries, 1);
});

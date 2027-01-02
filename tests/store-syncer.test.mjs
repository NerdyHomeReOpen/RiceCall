// The page of the main window passes on what has changed in its store, and the small windows take over just that.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, draw, getDefaultServer, getDefaultUser, store, tell } from './window-stubs.mjs';

const { default: StoreSyncer } = await import('@/providers/StoreSyncer');
const { getDefaultChannel } = await import('@/utils/default');
const friend = (userId) => ({ ...getDefaultUser({ userId }), properties: {} });
const channel = (channelId) => getDefaultChannel({ channelId });
const change = (...changes) => act(async () => changes.forEach((action) => store.dispatch(action)));

test('the main window passes on everything once, and then only the lists that have changed', async (t) => {
  const sent = [];
  window.ipcRenderer.syncStoreState = (state) => void sent.push(state);
  t.after(() => void delete window.ipcRenderer.syncStoreState);
  await change(actions.setUser(getDefaultUser({ userId: 'me' })), actions.setFriends([friend('ann')]), actions.setChannels([channel('a')]));
  await draw(t, createElement(StoreSyncer.Master));
  assert.equal(sent.length, 1);
  assert.equal(Object.keys(sent[0]).length, 16);
  await change(actions.setChannels([channel('a'), channel('b')]));
  await change(actions.setFriends([]), actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));
  assert.deepEqual(sent.slice(1).map(Object.keys), [['channels'], ['friends', 'currentServer']]);

  assert.deepEqual(
    sent[1].channels.map(({ channelId }) => channelId),
    ['a', 'b'],
  );
});

test('a small window begins with everything, and keeps what a change does not name', async (t) => {
  const { user, friends, channels, ...rest } = Object.fromEntries(Object.entries(store.getState()).map(([name, { data }]) => [name, data]));
  const first = { ...rest, user: getDefaultUser({ userId: 'me', name: 'Me' }), friends: [friend('ann')], channels: [channel('a')] };
  window.ipcRenderer.getStoreState = () => first;
  t.after(() => void delete window.ipcRenderer.getStoreState);
  await change(actions.setUser(user), actions.setFriends(friends), actions.setChannels(channels));
  await draw(t, createElement(StoreSyncer.Slave));
  const shown = () => [store.getState().user.data.name, store.getState().friends.data.map(({ userId }) => userId), store.getState().channels.data.map(({ channelId }) => channelId)];
  assert.deepEqual(shown(), ['Me', ['ann'], ['a']]);
  await tell('store-state', { channels: [channel('a'), channel('b')] });
  assert.deepEqual(shown(), ['Me', ['ann'], ['a', 'b']]);
  await tell('store-state', { user: getDefaultUser({ userId: 'me', name: 'New' }), friends: [] });
  assert.deepEqual(shown(), ['New', [], ['a', 'b']]);
});

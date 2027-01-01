// The group in which a friend is: a click on it leads there, so it is never the one before.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act } from 'react';

import { actions, getDefaultServer, getDefaultUser, openWindow, store } from './window-stubs.mjs';

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/Loading' ? { url: 'provider:loading', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) =>
    url === 'provider:loading' ? { format: 'module', source: 'export const useLoading = () => ({ getIsLoading: () => false, loadServer: () => {} });', shortCircuit: true } : nextLoad(url, context),
});

const { createElement } = await import('react');
const { draw } = await import('./window-stubs.mjs');
const { default: FriendTab } = await import('@/components/views/pages/friend/FriendTab');
const { useAppSelector } = await import('@/hooks/useStore');
const { RelationStatus } = await import('@/types');
const user = getDefaultUser({ userId: 'other', name: 'Other', status: 'online' });
const friend = (more) => ({ ...user, currentServerId: null, properties: { relationStatus: RelationStatus.Friend, isBlocked: false, note: '', friendGroupId: null }, ...more });
const Row = () => createElement(FriendTab, { friend: useAppSelector((state) => state.friends.data[0]) });

const PLACES = {
  'the list of friends': (t) => draw(t, createElement(Row)),
  'the private chat': (t, answers) => openWindow(t, 'directMessage', { target: user, answers }),
};

for (const [name, open] of Object.entries(PLACES)) {
  test(`${name}: a slow answer about the last group does not replace the present one`, async (t) => {
    const waiting = {};
    const fetchServer = ({ serverId }) => new Promise((resolve) => (waiting[serverId] = () => resolve({ ok: true, data: getDefaultServer({ serverId, name: `Group ${serverId}` }) })));
    window.ipcRenderer.fetchServer = fetchServer;
    t.after(() => delete window.ipcRenderer.fetchServer);
    store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
    store.dispatch(actions.setFriends([friend({ currentServerId: 'a' })]));
    const page = await open(t, { fetchServer });
    const go = (currentServerId) => act(async () => void store.dispatch(actions.updateFriends([{ targetId: 'other', update: { currentServerId } }])));
    const answer = (serverId) => act(async () => waiting[serverId]());
    const shown = () => page.text().match(/Group \w/g) ?? [];
    await answer('a');
    assert.deepEqual(shown(), ['Group a']);
    await go('b');
    assert.deepEqual(shown(), []);
    await go('c');
    await answer('c');
    await answer('b');
    assert.deepEqual(shown(), ['Group c']);
    await go(null);
    assert.deepEqual(shown(), []);
  });
}

test('the private chat follows the friend: online, offline, name and picture', async (t) => {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setFriends([friend({ status: 'offline' })]));
  const page = await openWindow(t, 'directMessage', { target: { ...user, status: 'offline' } });
  const update = (change) => act(async () => void store.dispatch(actions.updateFriends([{ targetId: 'other', update: change }])));
  assert.match(page.text(), /non-online-message/);
  await update({ status: 'online', name: 'Renamed' });
  assert.doesNotMatch(page.text(), /non-online-message/);
  assert.match(page.text(), /Renamed/);
  await update({ status: 'offline' });
  assert.match(page.text(), /non-online-message/);
});

test('the private chat with a stranger shows what was read when it opened', async (t) => {
  store.dispatch(actions.setFriends([friend({ name: 'Old name', properties: { relationStatus: RelationStatus.Stranger, isBlocked: false, note: '', friendGroupId: null } })]));
  const page = await openWindow(t, 'directMessage', { target: user });
  assert.match(page.text(), /Other/);
  assert.doesNotMatch(page.text(), /Old name/);
});

test('the same picture can be chosen again after one that was chosen during an upload', async (t) => {
  store.dispatch(actions.setFriends([]));
  window.ipcRenderer.uploadImage = () => new Promise(() => {});
  t.after(() => delete window.ipcRenderer.uploadImage);
  const page = await openWindow(t, 'directMessage', { target: user });
  const field = page.all((node) => node.attributes.type === 'file' || node.type === 'file')[0];

  for (const name of ['first', 'second']) {
    await act(async () => {
      Object.assign(field, { value: name, files: [new Blob([name])] });
      field.dispatch('change');
      for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
    });

    // A browser says nothing about a file that is in the field already.
    assert.equal(field.value, '');
  }
});

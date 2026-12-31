// A blocked friend stays a friend, but Main Service sends no changes of them, and both sides look offline to each other.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, calls, draw, getDefaultFriendGroup, getDefaultUser, openWindow, store, textOf } from './window-stubs.mjs';

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/Loading' ? { url: 'provider:loading', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) =>
    url === 'provider:loading' ? { format: 'module', source: 'export const useLoading = () => ({ getIsLoading: () => false, loadServer: () => {} });', shortCircuit: true } : nextLoad(url, context),
});

const { RelationStatus } = await import('@/types');
const { default: FriendGroupTab } = await import('@/components/views/pages/friend/FriendGroupTab');
const { useAppSelector } = await import('@/hooks/useStore');

const friend = (isBlocked, data = {}) => ({
  ...getDefaultUser({ userId: 'other', name: 'Name in the list', status: isBlocked ? 'offline' : 'online', ...data }),
  currentServerId: null,
  properties: { relationStatus: RelationStatus.Friend, isBlocked, note: 'Note', friendGroupId: 'group' },
});

const now = getDefaultUser({ userId: 'other', name: 'Name of today', status: 'online' });

async function open(t, type, isBlocked) {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setFriends([friend(isBlocked)]));
  const asked = [];

  const fetchUser = async (query) => {
    asked.push(query.userId);
    return { ok: true, data: now };
  };

  const page = await openWindow(t, type, { target: now, answers: { fetchUser } });
  return { page, asked };
}

for (const type of ['userInfo', 'directMessage']) {
  test(`${type} reads a blocked friend anew, and shows any other friend as the App has them`, async (t) => {
    const blocked = await open(t, type, true);
    assert.deepEqual(blocked.asked, ['other']);
    assert.match(blocked.page.text(), /Name of today/);
    assert.doesNotMatch(blocked.page.text(), /Name in the list/);
    const other = await open(t, type, false);
    assert.deepEqual(other.asked, []);
    assert.match(other.page.text(), /Name in the list/);
  });
}

test('a private chat treats a blocked friend like somebody who is no friend, and cannot shake their window', async (t) => {
  const shake = (page) => page.all((node) => node.nodeName === 'BUTTON' && node.attributes.class?.includes('Nudge'))[0];
  const { page } = await open(t, 'directMessage', true);
  assert.match(page.text(), /non-friend-message/);
  assert.doesNotMatch(page.text(), /non-online-message/);
  assert.equal('disabled' in shake(page).attributes, true);
  await act(async () => void store.dispatch(actions.updateFriends([{ targetId: 'other', update: { status: 'online', properties: { isBlocked: false } } }])));
  assert.doesNotMatch(page.text(), /non-(?:online|friend)-message/);
  assert.equal('disabled' in shake(page).attributes, false);
  assert.deepEqual(calls.sent, []);
});

// Each group with the friends that the App has.
const Groups = () => {
  const friends = useAppSelector((state) => state.friends.data);

  return ['default', 'group', 'stranger', 'blacklist'].map((friendGroupId) =>
    createElement('section', { key: friendGroupId, id: friendGroupId }, createElement(FriendGroupTab, { friendGroup: getDefaultFriendGroup({ friendGroupId }), friends })),
  );
};

test('a blocked friend goes to the blacklist, and comes back to the same group with the note', async (t) => {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setFriends([friend(false)]));
  const page = await draw(t, createElement(Groups));
  const where = () => page.all((node) => node.nodeName === 'SECTION' && /Note/.test(textOf(node))).map((node) => node.attributes.id);
  assert.deepEqual(where(), ['group']);
  const change = (update) => act(async () => void store.dispatch(actions.updateFriends([{ targetId: 'other', update }])));
  await change({ status: 'offline', currentServerId: null, properties: { isBlocked: true } });
  assert.deepEqual(where(), ['blacklist']);
  await change({ status: 'online', properties: { isBlocked: false } });
  assert.deepEqual(where(), ['group']);
});

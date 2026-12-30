// Opening a private chat may write down somebody as a stranger, but must not change a relation that there is.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { actions, calls, getDefaultUser, openWindow, store } from './window-stubs.mjs';

const { RelationStatus } = await import('@/types');
const row = (relationStatus) => ({ ...getDefaultUser({ userId: 'other' }), properties: { relationStatus, isBlocked: false, note: '', friendGroupId: null } });
const marks = () => calls.sent.filter(([event]) => event === 'markStranger');

// `listed` is what the App has read so far, and `kept` what Main Service has or why it does not answer.
async function openChat(t, { listed = [], kept = null, failure = null }) {
  const asked = [];
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setFriends(listed));

  window.ipcRenderer.fetchFriend = async (query) => {
    asked.push(query);
    return failure ? { ok: false, error: failure } : { ok: true, data: kept };
  };

  t.after(() => delete window.ipcRenderer.fetchFriend);
  await openWindow(t, 'directMessage', { target: getDefaultUser({ userId: 'other' }) });
  return asked;
}

test('somebody without any relation is written down as a stranger', async (t) => {
  assert.deepEqual(await openChat(t, {}), [{ userId: 'me', targetId: 'other' }]);
  assert.deepEqual(marks(), [['markStranger', { targetId: 'other' }]]);
});

for (const [name, relationStatus] of Object.entries({ 'a friend': RelationStatus.Friend, 'somebody who was asked to be a friend': RelationStatus.Pending, 'a stranger': RelationStatus.Stranger })) {
  test(`${name} in the list stays that`, async (t) => {
    await openChat(t, { listed: [row(relationStatus)], kept: row(relationStatus) });
    assert.deepEqual(marks(), []);
  });

  test(`${name} stays that while the list is not read yet`, async (t) => {
    await openChat(t, { kept: row(relationStatus) });
    assert.deepEqual(marks(), []);
  });
}

test('nothing is written when Main Service does not say what there is', async (t) => {
  await openChat(t, { failure: { status: 0, message: 'message:network-error' } });
  assert.deepEqual(marks(), []);
});

test('a friend stays one when the list is empty for a moment', async (t) => {
  await openChat(t, { listed: [row(RelationStatus.Friend)], kept: row(RelationStatus.Friend) });
  await act(async () => void store.dispatch(actions.setFriends([])));
  assert.deepEqual(marks(), []);
});

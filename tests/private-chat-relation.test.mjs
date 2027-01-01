// Somebody becomes a stranger of the user with the first message between them, which Main Service sees to. Opening the window alone does nothing.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { actions, calls, getDefaultUser, openWindow, store } from './window-stubs.mjs';

test('opening a private chat with somebody unknown asks for no relation and writes none down', async (t) => {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setFriends([]));
  const asked = [];

  const fetchFriend = async (query) => {
    asked.push(query);
    return { ok: true, data: null };
  };

  const page = await openWindow(t, 'directMessage', { target: getDefaultUser({ userId: 'other' }), answers: { fetchFriend } });
  assert.match(page.text(), /non-friend-message/);
  assert.deepEqual([calls.sent, asked], [[], []]);
});

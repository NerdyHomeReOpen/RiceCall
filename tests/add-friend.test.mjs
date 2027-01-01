// Adding somebody as a friend opens the window for the request that there already is.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calls, openWindow, getDefaultUser } from './window-stubs.mjs';

const { openApplyFriend } = await import('@/actions');

// `requests` has who has asked whom.
async function addFriend(t, requests) {
  // A window has to be there for the calls to be counted from the start.
  await openWindow(t, 'searchUser');

  window.ipcRenderer.fetchFriendApplication = async ({ senderId, receiverId }) => ({
    ok: true,
    data: requests.includes(`${senderId}>${receiverId}`) ? { sender: getDefaultUser({ userId: senderId }), description: '', sentAt: 1 } : null,
  });

  await openApplyFriend('me', 'other');
  return calls.opened.map((type, index) => [type, calls.openedWith[index]]);
}

const APPLY = ['applyFriend', { senderId: 'me', receiverId: 'other' }];
const APPROVE = ['approveFriend', { senderId: 'other' }];

for (const [name, requests, expected] of [
  ['nobody has asked', [], APPLY],
  ['the own request can be changed', ['me>other'], APPLY],
  ['the request of the other one can be accepted', ['other>me'], APPROVE],
  ['both have asked', ['me>other', 'other>me'], APPROVE],
]) {
  test(name, async (t) => assert.deepEqual(await addFriend(t, requests), [expected]));
}

test('a request that cannot be read says why and opens nothing else', async (t) => {
  await openWindow(t, 'searchUser');
  window.ipcRenderer.fetchFriendApplication = async () => ({ ok: false, error: { status: 0, message: 'message:request-timeout' } });
  await openApplyFriend('me', 'other');
  assert.deepEqual(calls.opened, ['dialogError']);
});

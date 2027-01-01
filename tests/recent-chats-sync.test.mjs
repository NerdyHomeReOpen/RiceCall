// When the user and somebody else last wrote to each other is part of the list of friends, and follows every message.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openApp } from './server-loading-stubs.mjs';

const { setFriends, store } = await import('@/store');

const row = (userId, lastMessageAt, { name = userId, ...properties } = {}) => ({
  userId,
  name,
  properties: { relationStatus: 2, isBlocked: false, note: '', friendGroupId: null, lastMessageAt, ...properties },
});

const times = () => Object.fromEntries(store.getState().friends.data.map(({ userId, properties }) => [userId, properties.lastMessageAt]));

// As Main Service sends it: both sides get the same message, with the IDs of the two in order.
function message(senderId, receiverId, sentAt, more = {}) {
  const [userId1, userId2] = [senderId, receiverId].sort();
  return { type: 'dm', content: 'hello', parameter: {}, contentMetadata: {}, sentAt, userId1, userId2, sender: { userId: senderId, name: senderId }, ...more };
}

async function open(t, { friends = [], ...reads } = {}) {
  const asked = [];

  const app = await openApp(t, {
    fetchFriends: async () => ({ ok: true, data: friends }),
    fetchUser: async ({ userId }) => {
      asked.push(userId);
      return { ok: true, data: { userId } };
    },
    ...reads,
  });

  t.after(() => store.dispatch(setFriends([])));
  await app.wait(0);
  return { ...app, asked };
}

for (const event of ['directMessage', 'shakeWindow']) {
  test(`${event}: the time follows whoever writes or is written to`, async (t) => {
    const app = await open(t, { friends: [row('ann', 3), row('ben', null)] });
    await app.receive(event, message('ann', 'me', 4));
    assert.deepEqual(times(), { ann: 4, ben: null });
    await app.receive(event, message('me', 'ben', 5));
    assert.deepEqual(times(), { ann: 4, ben: 5 });
  });
}

test('several messages at once count with the newest, also when an older one comes last', async (t) => {
  const app = await open(t, { friends: [row('ann', 1), row('ben', 1)] });
  await app.receive('directMessage', message('ann', 'me', 5), message('ben', 'me', 2), message('ann', 'me', 3));
  assert.deepEqual(times(), { ann: 5, ben: 2 });
});

test('a message changes nothing else about a friend', async (t) => {
  const before = row('ann', 1, { note: 'Sister', friendGroupId: 'group' });
  const app = await open(t, { friends: [before] });
  await app.receive('directMessage', message('ann', 'me', 2, { sender: { userId: 'ann', name: 'Other name' } }));
  assert.deepEqual(store.getState().friends.data, [row('ann', 2, { note: 'Sister', friendGroupId: 'group' })]);
});

test('Main Service adds somebody new before the first message, so nobody is looked up', async (t) => {
  const app = await open(t);
  await app.receive('friendAdd', { data: row('ann', 7, { relationStatus: 0 }) });
  await app.receive('directMessage', message('me', 'ann', 7));
  await app.receive('directMessage', message('ben', 'me', 8));
  await app.wait(0);
  assert.deepEqual([times(), app.asked], [{ ann: 7 }, []]);
});

test('a notice that a message was not delivered is no message', async (t) => {
  const app = await open(t, { friends: [row('ann', null)] });
  const { sender, ...notice } = message('me', 'ann', 1, { type: 'info' });
  await app.receive('directMessage', notice);
  assert.deepEqual(times(), { ann: null });
});

test('a message that comes while the friends are read is not lost', async (t) => {
  let answer;
  const app = await open(t, { fetchFriends: () => new Promise((resolve) => (answer = resolve)) });
  await app.receive('directMessage', message('ben', 'me', 5));
  answer({ ok: true, data: [row('ann', 2), row('ben', 1)] });
  await app.wait(0);
  assert.deepEqual(times(), { ann: 2, ben: 5 });
});

test('what was written during a block is there once it ends', async (t) => {
  const app = await open(t, { friends: [row('ann', 1, { isBlocked: true })] });
  await app.receive('friendUpdate', { targetId: 'ann', update: { properties: { isBlocked: false, lastMessageAt: 9 } } });
  assert.deepEqual(times(), { ann: 9 });
});

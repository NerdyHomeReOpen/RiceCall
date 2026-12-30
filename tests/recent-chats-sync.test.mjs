// Who the user has private chats with is read after the login and after a reconnect, and follows every message in between.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openApp } from './server-loading-stubs.mjs';

const { setDirectMessageConversations, setFriends, store } = await import('@/store');
const NOT_THERE = { status: 404, message: 'message:route-not-found' };
const OFFLINE = { status: 0, message: 'message:network-error' };
const person = (userId, name = userId) => ({ userId, name });
const chat = (userId, lastMessageAt, name) => ({ lastMessageAt, target: person(userId, name) });
const ids = () => store.getState().directMessageConversations.data.map(({ target }) => target.userId);

// As Main Service sends it: both sides get the same message, with the IDs of the two in order.
function message(senderId, receiverId, sentAt, { name, ...more } = {}) {
  const [userId1, userId2] = [senderId, receiverId].sort();
  return { type: 'dm', content: 'hello', parameter: {}, contentMetadata: {}, sentAt, userId1, userId2, sender: person(senderId, name), ...more };
}

async function open(t, { answers = [], friends = [], ...reads } = {}) {
  store.dispatch(setDirectMessageConversations([]));
  let count = 0;

  const app = await openApp(t, {
    fetchDirectMessageConversations: async () => {
      const answer = answers[Math.min(count++, answers.length - 1)] ?? [];
      return Array.isArray(answer) ? { ok: true, data: answer } : { ok: false, error: answer };
    },
    fetchFriends: async () => ({ ok: true, data: friends }),
    ...reads,
  });

  await app.wait(0);

  return {
    ...app,
    reads: () => count,
    reconnect: async () => {
      await app.receive('disconnect', 'transport close');
      await app.receive('connect', null);
      await app.receive('userUpdate', { update: { status: 'online' } });
      await app.wait(0);
    },
  };
}

test('the list is read after the login and once more after a reconnect', async (t) => {
  const app = await open(t, {
    answers: [
      [chat('ann', 2), chat('ben', 1)],
      [chat('cid', 3), chat('ann', 2)],
    ],
  });

  assert.deepEqual([ids(), app.reads()], [['ann', 'ben'], 1]);
  await app.reconnect();
  assert.deepEqual([ids(), app.reads()], [['cid', 'ann'], 2]);
});

test('a list that cannot be read says why once and stays as it is', async (t) => {
  const app = await open(t, { answers: [OFFLINE] });
  assert.deepEqual(app.dialogs, [['dialogError', OFFLINE.message]]);
  await app.receive('directMessage', message('ann', 'me', 1));
  await app.reconnect();
  assert.deepEqual([ids(), app.dialogs.length], [['ann'], 1]);
});

test('a list that cannot be read again after a reconnect stays as it is, like the others', async (t) => {
  const app = await open(t, { answers: [[chat('ann', 1)], OFFLINE] });
  await app.reconnect();
  assert.deepEqual([ids(), app.reads(), app.dialogs], [['ann'], 2, []]);
});

test('a Main Service that does not know the list yet is no failure', async (t) => {
  const app = await open(t, { answers: [NOT_THERE] });
  assert.deepEqual(app.dialogs, []);
  await app.receive('directMessage', message('ann', 'me', 1));
  assert.deepEqual(ids(), ['ann']);
});

for (const event of ['directMessage', 'shakeWindow']) {
  test(`${event}: whoever writes or is written to moves to the top`, async (t) => {
    const app = await open(t, { answers: [[chat('ann', 3), chat('ben', 2), chat('cid', 1)]] });
    await app.receive(event, message('cid', 'me', 4));
    assert.deepEqual(ids(), ['cid', 'ann', 'ben']);
    await app.receive(event, message('me', 'ben', 5));
    assert.deepEqual(ids(), ['ben', 'cid', 'ann']);
  });
}

test('several messages at once leave the newest at the top', async (t) => {
  const app = await open(t);
  await app.receive('directMessage', message('ann', 'me', 1), message('ben', 'me', 2), message('ann', 'me', 3));
  assert.deepEqual(ids(), ['ann', 'ben']);
});

test('the list keeps the newest 100', async (t) => {
  const chats = Array.from({ length: 100 }, (_, index) => chat(`user-${index}`, 100 - index));
  const app = await open(t, { answers: [chats] });
  await app.receive('directMessage', message('ann', 'me', 200));
  assert.deepEqual([ids().length, ids()[0], ids().at(-1)], [100, 'ann', 'user-98']);
});

test('a person who writes brings their name as it is now', async (t) => {
  const app = await open(t, { answers: [[chat('ann', 1, 'Old')]] });
  await app.receive('directMessage', message('ann', 'me', 2, { name: 'New' }));
  assert.equal(store.getState().directMessageConversations.data[0].target.name, 'New');
});

test('somebody new whom the user writes to is there, from the friends or from Main Service', async (t) => {
  const asked = [];
  const friend = { ...person('ann', 'Ann'), properties: { relationStatus: 2 } };

  const app = await open(t, {
    friends: [friend],
    fetchUser: async ({ userId }) => {
      asked.push(userId);
      return { ok: true, data: person(userId, 'Read') };
    },
  });

  await app.receive('directMessage', message('me', 'ann', 1));
  await app.receive('directMessage', message('me', 'ben', 2));
  await app.wait(0);
  assert.deepEqual([ids(), asked], [['ben', 'ann'], ['ben']]);
  assert.equal(store.getState().directMessageConversations.data[0].target.name, 'Read');
});

test('a notice that a message was not delivered is no conversation', async (t) => {
  const app = await open(t);
  const { sender, ...notice } = message('me', 'ann', 1, { type: 'info' });
  await app.receive('directMessage', notice);
  await app.wait(0);
  assert.deepEqual(ids(), []);
});

test('a message that comes while the list is read is not lost', async (t) => {
  let answer;
  const app = await open(t, { fetchDirectMessageConversations: () => new Promise((resolve) => (answer = resolve)) });
  await app.receive('directMessage', message('ben', 'me', 5));
  answer({ ok: true, data: [chat('ann', 2), chat('ben', 1)] });
  await app.wait(0);
  assert.deepEqual(ids(), ['ben', 'ann']);
});

// Main Service leaves out whom the user blocks, so their conversation has to be read when that ends.
test('the list is read again when somebody is no longer blocked, and not at any other change', async (t) => {
  const friend = (isBlocked) => ({ ...person('ann'), properties: { relationStatus: 0, isBlocked } });
  const app = await open(t, { answers: [[chat('ben', 1)], [chat('ann', 2), chat('ben', 1)]], friends: [friend(true)] });
  await app.receive('friendUpdate', { targetId: 'ann', update: { signature: 'x', properties: { note: 'n' } } });
  assert.equal(app.reads(), 1);
  await app.receive('friendUpdate', { targetId: 'ann', update: { properties: { isBlocked: false } } });
  await app.wait(0);
  assert.deepEqual([ids(), app.reads()], [['ann', 'ben'], 2]);
  store.dispatch(setFriends([]));
});

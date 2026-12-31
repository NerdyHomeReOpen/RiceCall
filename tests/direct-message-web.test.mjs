import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { openWeb } from './direct-message-web-stubs.mjs';

const { openDirectMessage } = await import('@/actions');

const message = (userId, content) => ({ type: 'dm', content, parameter: {}, contentMetadata: {}, sentAt: 1, userId1: 'me', userId2: userId, sender: { userId } });
const list = (count, userId = 'other') => Array.from({ length: count }, (_, index) => message(userId, `${userId}-${index + 1}`));
const contents = (messages) => messages.map(({ content }) => content);

for (const count of [5, 50]) {
  test(`${count} messages at once open one window that shows all of them in order`, async (t) => {
    const web = await openWeb(t);
    await web.receive('directMessage', ...list(count));
    assert.deepEqual([web.windows(), web.messages('other')], [['directMessage-other'], contents(list(count))]);
    await web.answer();
    assert.deepEqual([web.windows(), web.messages('other'), web.reads()], [['directMessage-other'], contents(list(count)), 1]);
  });
}

test('one event with several messages shows each of them', async (t) => {
  const web = await openWeb(t);
  await web.receiveTogether('directMessage', ...list(3));
  await web.answer();
  await web.receiveTogether('directMessage', ...list(2));
  assert.deepEqual(web.messages('other'), ['other-1', 'other-2', 'other-3', 'other-1', 'other-2']);
});

test('messages and shakes keep their order, and the window shakes', async (t) => {
  const web = await openWeb(t);
  await web.receive('directMessage', message('other', 'before'));
  await web.receive('shakeWindow', message('other', 'shake'));
  await web.receive('directMessage', message('other', 'after'));
  await web.answer();
  assert.deepEqual(web.messages('other'), ['before', 'shake', 'after']);
  assert.equal(web.shakes(), 1);
});

test('two messages with the same text and time are both shown', async (t) => {
  const web = await openWeb(t);
  await web.receive('directMessage', message('other', 'hi'), message('other', 'hi'));
  await web.answer();
  await web.receive('directMessage', message('other', 'hi'), message('other', 'hi'));
  assert.deepEqual(web.messages('other'), ['hi', 'hi', 'hi', 'hi']);
});

test('two people get a window each, with their own messages only', async (t) => {
  const web = await openWeb(t);
  const [a, b] = [list(3, 'a'), list(3, 'b')];
  for (let i = 0; i < 3; i++) await web.receive('directMessage', a[i], b[i]);
  await web.answer();
  assert.deepEqual(web.windows().sort(), ['directMessage-a', 'directMessage-b']);
  assert.deepEqual(web.messages('a'), contents(a));
  assert.deepEqual(web.messages('b'), contents(b));
});

test('an open window shows a message at once and no second window opens', async (t) => {
  const web = await openWeb(t);
  await web.open('directMessage', 'directMessage-other', { targetId: 'other' });
  await web.answer();
  await web.receive('directMessage', ...list(2));
  assert.deepEqual(web.messages('other'), ['other-1', 'other-2']);
  await web.answer();
  assert.deepEqual(web.opened, ['directMessage-other']);
  assert.deepEqual(web.messages('other'), ['other-1', 'other-2']);
});

test('after the window is closed, the next one shows only what arrived since', async (t) => {
  const web = await openWeb(t);
  await web.receive('directMessage', message('other', 'old'));
  await web.answer();
  await web.close('directMessage-other');
  await web.receive('directMessage', message('other', 'new'));
  await web.answer();
  assert.deepEqual(web.messages('other'), ['new']);
});

test('the messages of a person who could not be read are shown all the same', async (t) => {
  const web = await openWeb(t);
  await web.receive('directMessage', message('other', 'first'));
  await web.answer(400);
  await web.receive('directMessage', message('other', 'second'));
  assert.deepEqual([web.windows(), web.messages('other'), web.reads()], [['directMessage-other'], ['first', 'second'], 1]);
});

test('several messages at once keep a window at its end, and count one by one in a window that was scrolled up', async (t) => {
  const web = await openWeb(t);
  await web.receive('directMessage', ...list(20));
  await web.answer();
  await web.wait(50);
  const box = web.scrollBox('other');
  assert.equal(box.scrollTop, box.scrollHeight - box.clientHeight);
  assert.equal(web.unread(), 0);
  box.scrollTop = 0;
  await act(async () => box.dispatch('scroll'));
  await web.receive('directMessage', ...list(3));
  await web.wait(50);
  assert.equal(box.scrollTop, 0);
  assert.equal(web.unread(), 3);
});

test('what the user sends opens no window, and is shown in the one that is open', async (t) => {
  const web = await openWeb(t);
  const invitation = (content) => ({ ...message('other', content), sender: { userId: 'me' } });
  const refusal = { type: 'warn', content: 'refused', parameter: {}, contentMetadata: {}, sentAt: 1, userId1: 'me', userId2: 'other' };
  await web.receive('directMessage', invitation('first'), refusal);
  assert.deepEqual([web.windows(), web.opened], [[], []]);
  await web.open('directMessage', 'directMessage-other', { targetId: 'other' });
  await web.answer();
  assert.deepEqual(web.messages('other') ?? [], []);
  await web.receive('directMessage', invitation('second'), message('other', 'answer'), refusal);
  assert.deepEqual(web.messages('other'), ['second', 'answer', 'refused']);
});

test('a chat that is open stays as it is when it is opened by hand again', async (t) => {
  const web = await openWeb(t);
  await web.receive('directMessage', ...list(2));
  await act(async () => void openDirectMessage('other'));
  assert.deepEqual([web.windows(), web.messages('other')], [['directMessage-other'], ['other-1', 'other-2']]);
});

// The last one: two calls of act at the same time leave React without a queue.
test('a popup of any type that is asked for twice at once opens once', async (t) => {
  const web = await openWeb(t);
  await Promise.all([1, 2].map(() => web.open('aboutUs', 'aboutUs', {}, false)));
  assert.deepEqual(web.windows(), ['aboutUs']);
});

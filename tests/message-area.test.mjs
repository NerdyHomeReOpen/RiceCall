// A list of messages stays at its end while the user is there, whatever the height of a new message, and counts what comes while they read further up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement, useState } from 'react';

import { Node } from './dom-stubs.mjs';
import { draw } from './window-stubs.mjs';

const { useMessageArea } = await import('@/hooks/useMessageArea');
const VISIBLE = 300;

let observers = [];

const from = (userId) => ({ type: 'general', sender: { userId } });
const hint = { type: 'warn' };

let keyListeners = new Set();

// An area whose messages have the heights that the test gives them. Going to a place takes a few steps, as in a browser.
async function openArea(t, messages = []) {
  const { addEventListener, removeEventListener } = window;
  keyListeners = new Set();
  Object.assign(window, { addEventListener: (type, listener) => type === 'keydown' && keyListeners.add(listener), removeEventListener: (_, listener) => keyListeners.delete(listener) });
  t.after(() => Object.assign(window, { addEventListener, removeEventListener }));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let visible = VISIBLE;
  observers = [];

  t.mock.property(
    globalThis,
    'ResizeObserver',
    class {
      constructor(callback) {
        observers.push(callback);
      }

      observe = () => {};
      disconnect = () => {};
    },
  );

  let height = messages.reduce((sum, message) => sum + message.height, 0);
  let area;
  let shown;
  let setMessages;
  let goal = null;
  const setTop = (top) => act(async () => (Object.assign(area, { scrollTop: Math.max(0, Math.min(top, height - visible)) }), area.dispatch('scroll')));
  Node.prototype.scrollTo = ({ top }) => void (goal = top);
  t.after(() => delete Node.prototype.scrollTo);

  const Screen = () => {
    const [list, setList] = useState(messages);
    setMessages = setList;
    shown = useMessageArea(list, 'me');

    const keep = (node) => {
      shown.messageAreaRef.current = node;
      if (node) area = Object.defineProperties(node, { scrollHeight: { get: () => Math.max(visible, height), configurable: true }, clientHeight: { get: () => visible, configurable: true } });
    };

    return createElement('div', { ref: keep, onScroll: shown.handleScroll });
  };

  await draw(t, createElement(Screen));

  const finishScroll = async () => {
    if (goal === null) return;
    const [start, end] = [area.scrollTop, Math.min(goal, height - visible)];
    goal = null;
    for (const part of [0.3, 0.7, 1]) await setTop(start + (end - start) * part);
  };

  return {
    unread: () => shown.unreadMessageCount,
    isAtEnd: () => area.scrollTop >= height - visible,
    setTop,
    top: () => area.scrollTop,
    add: async (...added) => {
      height += added.reduce((sum, message) => sum + message.height, 0);
      await act(async () => setMessages((list) => [...list, ...added]));
    },
    clear: async () => {
      height = 0;
      area.scrollTop = 0;
      await act(async () => setMessages([]));
    },
    // Something above or below the area takes some of its height.
    resize: async (next) => {
      visible = next;
      await act(async () => observers.forEach((tell) => tell()));
      await finishScroll();
    },
    // The area begins to move a moment after a message, and arrives.
    settle: async () => {
      await act(async () => t.mock.timers.tick(50));
      await finishScroll();
    },
    startScroll: () => act(async () => t.mock.timers.tick(50)),
    finishScroll,
    click: async () => {
      await act(async () => shown.scrollToEnd());
      await finishScroll();
    },
    escape: async () => {
      await act(async () => keyListeners.forEach((listener) => listener({ key: 'Escape' })));
      await finishScroll();
    },
  };
}

const message = (userId, height = 40) => ({ ...from(userId), height });

for (const height of [40, 99, 101, 2000]) {
  test(`a message ${height} px high from somebody else is shown when the user is at the end`, async (t) => {
    const area = await openArea(t, [message('other', 1000)]);
    await area.settle();
    await area.add(message('other', height));
    await area.settle();
    assert.deepEqual([area.isAtEnd(), area.unread()], [true, 0]);
  });
}

test('a message that comes while the area still moves to a high one is shown too', async (t) => {
  const area = await openArea(t, [message('other', 1000)]);
  await area.settle();
  await area.add(message('other', 2000));
  await area.startScroll();
  await area.setTop(900);
  await area.add(message('other', 300));
  await area.settle();
  assert.deepEqual([area.isAtEnd(), area.unread()], [true, 0]);
});

test('messages that come while the user reads further up are counted one by one, and the place stays', async (t) => {
  const area = await openArea(t, [message('other', 2000)]);
  await area.settle();
  await area.setTop(500);
  await area.add(message('other'), message('ann'));
  await area.add(message('other', 500));
  await area.settle();
  assert.deepEqual([area.isAtEnd(), area.unread()], [false, 3]);
});

for (const [name, act] of [
  ['a click on the new messages', (area) => area.click()],
  ['the Escape key', (area) => area.escape()],
  ['going down by hand', (area) => area.setTop(100_000)],
]) {
  test(`${name} shows them and ends the count`, async (t) => {
    const area = await openArea(t, [message('other', 2000)]);
    await area.settle();
    await area.setTop(500);
    await area.add(message('other', 500));
    await area.settle();
    await act(area);
    assert.deepEqual([area.isAtEnd(), area.unread()], [true, 0]);
    await area.add(message('other', 500));
    await area.settle();
    assert.equal(area.isAtEnd(), true);
  });
}

for (const [name, own] of [
  ['an own message', message('me')],
  ['a hint of the App', { ...hint, height: 40 }],
]) {
  test(`${name} is shown wherever the user is`, async (t) => {
    const area = await openArea(t, [message('other', 2000)]);
    await area.settle();
    await area.setTop(0);
    await area.add(own);
    await area.settle();
    assert.equal(area.isAtEnd(), true);
  });
}

test('after the messages were cleared, nothing counts as new and the next one is shown', async (t) => {
  const area = await openArea(t, [message('other', 2000)]);
  await area.settle();
  await area.setTop(0);
  await area.add(message('other'));
  assert.equal(area.unread(), 1);
  await area.clear();
  assert.equal(area.unread(), 0);
  await area.add(message('other', 900));
  await area.settle();
  assert.deepEqual([area.isAtEnd(), area.unread()], [true, 0]);
});

test('an area that gets lower keeps its last message, and its place when the user reads further up', async (t) => {
  const area = await openArea(t, [message('other', 2000)]);
  await area.settle();
  await area.resize(200);
  assert.equal(area.isAtEnd(), true);
  await area.setTop(500);
  await area.resize(150);
  assert.equal(area.top(), 500);
});

// The user hears of a friend who comes online, for the friends they have chosen.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { openApp } from './server-loading-stubs.mjs';

const { default: i18next } = await import('i18next');
const { setFriends, store } = await import('@/store');

await i18next.init({ lng: 'en-US', resources: { 'en-US': { app: { 'friend-online-notice': '{{0}} is now online' } } }, defaultNS: 'app', interpolation: { escapeValue: false } });

const opened = [];
const shown = [];

let isAppShown = false;

const friend = (userId, status, { avatarUrl = '', note = '', notifyOnline = true } = {}) => ({
  userId,
  name: `Name of ${userId}`,
  avatarUrl,
  status,
  properties: { relationStatus: 2, isBlocked: false, note, friendGroupId: null, lastMessageAt: null, hideOnline: false, notifyOnline },
});

class Notification {
  constructor(title, options) {
    Object.assign(this, { title, ...options });
    shown.push(this);
  }
}

// `read` answers a request for the list of friends, which may be `friends` with changes by then.
async function open(t, friends, read = async () => [...friends]) {
  opened.length = 0;
  shown.length = 0;
  isAppShown = false;
  globalThis.Notification = Notification;

  const app = await openApp(t, {
    fetchFriends: async () => ({ ok: true, data: await read() }),
    showApp: () => void (isAppShown = true),
    openPopup: (...popup) => void opened.push(popup),
  });

  t.after(() => {
    delete globalThis.Notification;
    store.dispatch(setFriends([]));
  });

  await app.wait(0);
  const change = (targetId, update) => app.receive('friendUpdate', { targetId, update });

  // Main Service sends nothing of what happened in between, so the App reads its lists again.
  const reconnect = async () => {
    await app.receive('connect');
    await app.receive('userUpdate', { update: {} });
    await app.wait(0);
  };

  return { ...app, change, reconnect, names: () => shown.map(({ tag }) => tag) };
}

test('the user hears once of a friend who comes online, and not of one who is there already', async (t) => {
  const app = await open(t, [friend('ann', 'offline'), friend('ben', 'online'), friend('cat', 'offline')]);
  assert.deepEqual(app.names(), []);
  await app.change('ann', { status: 'dnd' });
  assert.deepEqual(app.names(), ['friend-online-ann']);

  for (const [who, update] of [
    ['ann', { status: 'online' }],
    ['ben', { status: 'idle' }],
    ['ben', { status: 'offline' }],
    ['cat', { signature: 'new' }],
    ['cat', { status: 'offline' }],
    ['somebody', { status: 'online' }],
  ]) {
    await app.change(who, update);
  }

  assert.deepEqual(app.names(), ['friend-online-ann']);
  await app.change('ben', { status: 'online' });
  assert.deepEqual(app.names(), ['friend-online-ann', 'friend-online-ben']);
});

test('several changes at once tell the user of each friend who came online', async (t) => {
  const app = await open(t, [friend('ann', 'offline'), friend('ben', 'offline')]);
  await app.receive('friendUpdate', { targetId: 'ann', update: { status: 'online' } }, { targetId: 'ann', update: { status: 'idle' } }, { targetId: 'ben', update: { status: 'online' } });
  assert.deepEqual([...new Set(app.names())], ['friend-online-ann', 'friend-online-ben']);
});

test('the user does not hear of a friend they have not chosen', async (t) => {
  const app = await open(t, [friend('ann', 'offline', { notifyOnline: false })]);
  await app.change('ann', { status: 'online' });
  assert.deepEqual(app.names(), []);
});

test('after a reconnect the user hears once of each chosen friend who came online meanwhile', async (t) => {
  const friends = [friend('ann', 'offline'), friend('ben', 'online'), friend('cat', 'offline', { notifyOnline: false }), friend('dan', 'offline')];
  const app = await open(t, friends);
  await app.receive('disconnect');
  friends.splice(0, 4, friend('ann', 'online'), friend('ben', 'online'), friend('cat', 'online', { notifyOnline: false }), friend('dan', 'offline'), friend('eve', 'online'));
  await app.reconnect();
  assert.deepEqual(app.names(), ['friend-online-ann']);
  await app.receive('disconnect');
  await app.reconnect();
  assert.deepEqual(app.names(), ['friend-online-ann']);
});

test('a friend who comes online while the list is read again is told of once, even if the answer is older', async (t) => {
  const answers = [];
  let isWaiting = false;
  const app = await open(t, [], () => (isWaiting ? new Promise((resolve) => answers.push(resolve)) : [friend('ann', 'offline')]));
  isWaiting = true;
  await app.receive('disconnect');
  await app.reconnect();
  await app.change('ann', { status: 'online' });
  assert.deepEqual(app.names(), ['friend-online-ann']);
  await act(async () => answers.at(-1)([friend('ann', 'offline')]));
  assert.equal(store.getState().friends.data[0].status, 'online');
  assert.deepEqual(app.names(), ['friend-online-ann']);
});

test('the notice has the name and the picture that the user knows, and leads to the chat in the App', async (t) => {
  const app = await open(t, [friend('ann', 'offline', { note: 'Sister', avatarUrl: 'https://pictures.example/ann' }), friend('ben', 'offline')]);
  await app.change('ann', { status: 'online' });
  await app.change('ben', { status: 'online' });

  assert.deepEqual(
    shown.map(({ title, icon }) => [title, icon]),
    [
      ['Sister is now online', 'https://pictures.example/ann'],
      ['Name of ben is now online', '/default/userAvatar.webp'],
    ],
  );

  shown[0].onclick();
  assert.deepEqual([isAppShown, opened], [true, [['directMessage', 'directMessage-ann', { targetId: 'ann' }, false]]]);
});

test('without notices in the browser the list of friends changes all the same', async (t) => {
  const app = await open(t, [friend('ann', 'offline')]);

  globalThis.Notification = class {
    constructor() {
      throw new TypeError('Illegal constructor');
    }
  };

  await app.change('ann', { status: 'online' });
  assert.equal(store.getState().friends.data[0].status, 'online');
});

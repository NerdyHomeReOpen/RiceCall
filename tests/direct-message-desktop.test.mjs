import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Script, createContext } from 'node:vm';

import { startApp } from './main-process-stubs.mjs';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const PRELOAD = new Script(readFileSync(new URL('../src/main/preload.js', import.meta.url), 'utf8'));
const ipc = await import('@/main/ipc');
const { modules } = await import('@/main/modules');
const { openDirectMessage } = await import('@/actions');

const item = (userId, content, event = 'directMessage') => ({
  event,
  message: { type: 'dm', content, parameter: {}, contentMetadata: {}, sentAt: 1, userId1: 'me', userId2: userId, sender: { userId } },
});

const list = (count, userId = 'other') => Array.from({ length: count }, (_, index) => item(userId, `${userId}-${index + 1}`));
const contents = (items) => items.map(({ message }) => message.content);

// What the real preload script gives a window whose page has loaded. Until then, a message the main process sends to the window is lost, as in Electron.
function loadPreload(app, window) {
  const listeners = new Map();
  let bridge;

  const ipcRenderer = {
    on: (channel, listener) => listeners.set(channel, (listeners.get(channel) ?? new Set()).add(listener)),
    removeListener: (channel, listener) => listeners.get(channel).delete(listener),
    send: (channel, ...args) => app.ipc.emit(channel, {}, ...args),
    sendSync: (channel, ...args) => {
      const event = {};
      app.ipc.emit(channel, event, ...args);
      return event.returnValue;
    },
  };

  PRELOAD.runInContext(createContext({ require: () => ({ ipcRenderer, contextBridge: { exposeInMainWorld: (name, api) => void (name === 'ipcRenderer' && (bridge = api)) } }) }));
  window.webContents.send = (channel, ...args) => listeners.get(channel)?.forEach((listener) => listener({}, ...args));
  return bridge;
}

// The screens' way to the main process leads to the window that is calling.
let current;

Object.defineProperty(modules, 'default', { get: () => current });

// Starts the App for a user who is logged in.
async function openDesktop(t) {
  const app = await startApp(t);

  const mainBridge = loadPreload(
    app,
    app.windows().find((window) => window !== app.authWindow),
  );

  const inMainWindow = (run) => {
    current = mainBridge;
    run();
  };

  const popup = (userId) => app.popups()[`directMessage-${userId}`];

  return {
    app,
    windows: () => Object.keys(app.popups()).filter((id) => id.startsWith('directMessage-')),
    receive: (...items) => inMainWindow(() => items.forEach((entry) => ipc.directMessages.receive(entry.message.sender.userId, entry))),
    // What the main window hears back of a message that the user has sent.
    send: (userId, entry) => inMainWindow(() => ipc.directMessages.receive(userId, entry, { isOwn: true })),
    openByHand: (userId) => inMainWindow(() => openDirectMessage(userId)),
    close: (userId) => popup(userId).close(),
    // The page of a window has loaded and shows the conversation; the result grows with every item it gets.
    startPage: (userId) => {
      const shown = [];
      current = loadPreload(app, popup(userId));
      ipc.directMessages.onReceive(`directMessage-${userId}`, (items) => shown.push(...items));
      return shown;
    },
  };
}

for (const count of [5, 50]) {
  test(`${count} messages before the window is there are all in it, in order`, async (t) => {
    const desktop = await openDesktop(t);
    const items = list(count);
    desktop.receive(...items);
    await desktop.app.settle();
    assert.deepEqual(desktop.windows(), ['directMessage-other']);
    assert.deepEqual(desktop.startPage('other'), items);
  });
}

test('messages that arrive while the page of the window loads come once each, in order', async (t) => {
  const desktop = await openDesktop(t);
  const items = list(4);

  for (const entry of items) {
    desktop.receive(entry);
    await desktop.app.settle();
  }

  assert.deepEqual(desktop.windows(), ['directMessage-other']);
  assert.deepEqual(desktop.startPage('other'), items);
});

test('a window that is closed before its page has loaded leaves its messages to the next one', async (t) => {
  const desktop = await openDesktop(t);
  desktop.receive(...list(2));
  await desktop.app.settle();
  desktop.close('other');
  await desktop.app.settle();
  assert.deepEqual(desktop.windows(), []);
  desktop.receive(item('other', 'new'));
  await desktop.app.settle();
  assert.deepEqual(contents(desktop.startPage('other')), ['other-1', 'other-2', 'new']);
});

test('messages and shakes are kept until the page has loaded, and each comes once', async (t) => {
  const desktop = await openDesktop(t);
  const items = [item('other', 'first'), item('other', 'shake', 'shakeWindow'), item('other', 'same'), item('other', 'same'), item('other', 'last')];
  desktop.receive(items[0]);
  await desktop.app.settle();
  desktop.receive(items[1], items[2]);
  await desktop.app.settle();
  const shown = desktop.startPage('other');
  assert.deepEqual(shown, items.slice(0, 3));
  desktop.receive(items[3], items[4]);
  assert.deepEqual(shown, items);
  assert.deepEqual(desktop.windows(), ['directMessage-other']);
});

test('two people get a window each, with their own messages only', async (t) => {
  const desktop = await openDesktop(t);
  const [a, b] = [list(3, 'a'), list(3, 'b')];
  for (let i = 0; i < 3; i++) desktop.receive(a[i], b[i]);
  await desktop.app.settle();
  assert.deepEqual(desktop.windows().sort(), ['directMessage-a', 'directMessage-b']);
  const [shownA, shownB] = [desktop.startPage('a'), desktop.startPage('b')];
  desktop.receive(item('a', 'later'));
  assert.deepEqual(contents(shownA), [...contents(a), 'later']);
  assert.deepEqual(shownB, b);
});

test('after the window is closed, the next one shows only what arrived since', async (t) => {
  const desktop = await openDesktop(t);
  desktop.receive(...list(2));
  await desktop.app.settle();
  desktop.startPage('other');
  desktop.close('other');
  assert.deepEqual(desktop.windows(), []);
  desktop.receive(item('other', 'new'));
  await desktop.app.settle();
  assert.deepEqual(contents(desktop.startPage('other')), ['new']);
});

test('messages that no page has taken yet are shown with the next window', async (t) => {
  const desktop = await openDesktop(t);
  desktop.receive(...list(2));
  await desktop.app.settle();
  desktop.close('other');
  assert.deepEqual(desktop.windows(), []);
  desktop.receive(item('other', 'new'));
  await desktop.app.settle();
  assert.deepEqual(contents(desktop.startPage('other')), [...contents(list(2)), 'new']);
});

test('a window leaves nothing behind in the main process once it is gone', async (t) => {
  const desktop = await openDesktop(t);
  const listeners = () => desktop.app.ipc.eventNames().filter((name) => String(name).startsWith('get-initial-data')).length;
  const before = listeners();

  for (const userId of ['a', 'b', 'c']) {
    desktop.receive(item(userId, 'hello'));
    await desktop.app.settle();
    desktop.close(userId);
  }

  assert.equal(listeners(), before);
});

test('a window that is opened by hand again comes to the front with the keyboard, and keeps its messages', async (t) => {
  for (const isIconic of [false, true]) {
    const desktop = await openDesktop(t);
    desktop.receive(item('other', 'first'));
    await desktop.app.settle();
    const shown = desktop.startPage('other');
    const window = desktop.app.popups()['directMessage-other'];
    await desktop.app.tellDrawn(window);
    const done = [];
    for (const method of ['restore', 'show', 'showInactive']) window[method] = () => void done.push(method);
    window.isIconic = isIconic;
    desktop.openByHand('other');
    await desktop.app.settle();
    assert.deepEqual([desktop.app.popups()['directMessage-other'], done], [window, isIconic ? ['restore', 'show'] : ['show']]);
    desktop.receive(item('other', 'second'));
    assert.deepEqual(contents(shown), ['first', 'second']);
    t.mock.timers.reset();
  }
});

test('nothing of the previous user is left after a logout', async (t) => {
  const desktop = await openDesktop(t);
  desktop.receive(item('waiting', 'secret'));
  await desktop.app.settle();
  desktop.receive(item('loading', 'secret'));
  await desktop.app.logout();

  // The main window still hands over what it got just before.
  desktop.receive(item('late', 'secret'));

  await desktop.app.settle();
  assert.deepEqual(desktop.windows(), []);
  desktop.app.login();

  for (const userId of ['waiting', 'loading', 'late']) {
    desktop.receive(item(userId, 'new'));
    await desktop.app.settle();
    assert.deepEqual(contents(desktop.startPage(userId)), ['new']);
  }
});

test('what the user sends opens no window, waits for none, and is shown in the one that is open', async (t) => {
  const desktop = await openDesktop(t);
  const own = (content) => ({ ...item('other', content), message: { ...item('other', content).message, sender: { userId: 'me' } } });
  desktop.send('other', own('first'));
  await desktop.app.settle();
  assert.deepEqual(desktop.windows(), []);
  desktop.receive(item('other', 'hello'));
  await desktop.app.settle();
  const shown = desktop.startPage('other');
  desktop.send('other', own('second'));
  assert.deepEqual(contents(shown), ['hello', 'second']);
});

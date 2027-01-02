import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

const STUBS = {
  'next/image': 'export default () => null;',
  '@/components/features/markdown-content': `import { createElement } from "${import.meta.resolve('react')}"; export default ({ markdownText }) => createElement('div', { className: 'markdown-content' }, markdownText);`,
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('stub:') ? { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

const PAGE_SIZE = 10;

let messages = [];
let total = 0;
let requestedPages = [];

const fetchDirectMessages = async ({ page }) => {
  requestedPages.push(page);
  return { ok: true, data: { messages, total, page, pageSize: PAGE_SIZE } };
};

window.ipcRenderer = new Proxy({ fetchDirectMessages }, { get: (calls, name) => calls[name] ?? (() => noop) });
window.electronLog = { info: noop, warn: noop, error: noop };
globalThis.navigator.userAgent = 'Electron';

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const { default: ChatHistoryPopup } = await import('@/components/views/popups/chat-history');
const { setFriends, store, updateUser } = await import('@/store');
const { RelationStatus } = await import('@/types');
const { getDefaultUser } = await import('@/utils/default');
const friend = { ...getDefaultUser({ userId: 'other', name: 'Other' }), properties: { relationStatus: RelationStatus.Friend, isBlocked: false, note: '', friendGroupId: null } };
const messageAt = (messageId, sentAt) => ({ messageId, content: `text ${messageId}`, sentAt: sentAt.getTime(), sender: { ...friend, properties: { nickname: null } }, attachments: [] });
const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';

const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
};

async function open(t, history) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  messages = history.messages ?? [];
  total = history.total ?? messages.length;
  requestedPages = [];
  store.dispatch(setFriends([friend]));
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  await act(async () => {
    root.render(createElement(Provider, { store }, createElement(ChatHistoryPopup, { id: 'chatHistory', targetId: 'other' })));
    await settle();
  });

  const findAll = (matches) => {
    const found = [];
    container.find((node) => void (matches(node) && found.push(node)));
    return found;
  };

  const buttons = () => findAll((node) => node.nodeName === 'BUTTON');
  const pages = () => buttons().filter((node) => /^\d+$/.test(textOf(node)));

  return {
    text: () => textOf(container),
    texts: () => findAll((node) => node.attributes?.class === 'markdown-content').length,
    buttons,
    pages: () => pages().map(textOf),
    currentPage: () => textOf(pages().find((node) => node.attributes['aria-current'] === 'page')),
    goTo: (page) =>
      act(async () => {
        pages()
          .find((node) => textOf(node) === String(page))
          .dispatch('click');

        await settle();
      }),
  };
}

test('every message has its sender and the minute, and the day stands above', async (t) => {
  const history = await open(t, { messages: [messageAt(1, new Date(2026, 5, 26, 23, 42, 10)), messageAt(2, new Date(2026, 5, 26, 23, 42, 20)), messageAt(3, new Date(2026, 5, 27, 0, 5))] });
  assert.match(history.text(), /chat-history-date.*Other23:42text 1Other23:42text 2chat-history-date.*Other00:05text 3/);
});

test('the files of a message are below its text, and a message can be only files', async (t) => {
  const at = new Date(2026, 5, 26, 23, 42);
  const gone = { attachmentId: 'gone', fileName: 'gone.pdf', sizeBytes: 1, width: null, height: null, url: null };
  const kept = { ...gone, attachmentId: 'kept', fileName: 'kept.pdf', url: 'https://files.example/kept.pdf' };

  const history = await open(t, {
    messages: [
      { ...messageAt(1, at), attachments: [gone] },
      { ...messageAt(2, at), content: '', attachments: [kept] },
    ],
  });

  assert.match(history.text(), /23:42text 1attachment-expiredOther23:42kept\.pdf1 KBattachment-download/);
  assert.equal(history.texts(), 1);
});

test('a shake of the window says who sent it', async (t) => {
  store.dispatch(updateUser({ userId: 'me' }));
  const at = new Date(2026, 5, 26, 23, 42);
  const shake = { content: 'message:send-shake-window' };

  const history = await open(t, {
    messages: [
      { ...messageAt(1, at), ...shake },
      { ...messageAt(2, at), ...shake, sender: { ...getDefaultUser({ userId: 'me', name: 'Me' }), properties: { nickname: null } } },
    ],
  });

  assert.match(history.text(), /Other23:42message:receive-shake-windowMe23:42message:send-shake-window/);
});

test('deleting the history does not work yet: the button is grey and says nothing about it', async (t) => {
  const history = await open(t, {});
  const button = history.buttons().find((node) => textOf(node) === 'chat-history-delete');
  assert.ok('disabled' in button.attributes);
  assert.equal(history.text().includes('soon'), false);
});

test('a page is opened by its number', async (t) => {
  const history = await open(t, { total: 3 * PAGE_SIZE });
  assert.deepEqual(history.pages(), ['1', '2', '3']);
  assert.equal(history.currentPage(), '1');
  await history.goTo(3);
  assert.equal(history.currentPage(), '3');
  assert.deepEqual(requestedPages, [1, 3]);
  assert.match(history.text(), /3\/3/);
});

test('five numbers around the current page are there', async (t) => {
  const history = await open(t, { total: 9 * PAGE_SIZE });
  assert.deepEqual(history.pages(), ['1', '2', '3', '4', '5']);
  await history.goTo(5);
  assert.deepEqual(history.pages(), ['3', '4', '5', '6', '7']);
  await history.goTo(7);
  await history.goTo(9);
  assert.deepEqual(history.pages(), ['5', '6', '7', '8', '9']);
});

// Every read waits until the test answers it. `asked` has what each one asked for.
async function openWaiting(t, props = { targetId: 'other' }) {
  const asked = [];
  const waiting = [];
  const dialogs = [];

  const wait = (source) => (query) => {
    asked.push({ source, ...query });
    return new Promise((resolve) => waiting.push(resolve));
  };

  Object.assign(window.ipcRenderer, { fetchDirectMessages: wait('direct'), fetchChannelMessages: wait('channel'), openPopup: (type, id, data) => void dialogs.push([type, data.message]) });
  t.after(() => void Object.assign(window.ipcRenderer, { fetchDirectMessages, fetchChannelMessages: undefined, openPopup: undefined }));
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  store.dispatch(setFriends([friend, { ...friend, userId: 'second', name: 'Second' }]));
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  await act(async () => root.render(createElement(Provider, { store }, createElement(ChatHistoryPopup, { id: 'chatHistory', ...props }))));

  const run = (action) =>
    act(async () => {
      action();
      await settle();
    });

  const find = (matches) => container.find((node) => node.nodeType === 1 && matches(node));

  return {
    asked,
    dialogs,
    text: () => textOf(container),
    field: () => find((node) => node.attributes.id === 'chat-history-keyword'),
    answer: (result) => run(() => waiting.pop()(result)),
    choose: (name) => run(() => find((node) => node.attributes.class?.includes('friend-item') && textOf(node) === name).dispatch('click')),
    goTo: (page) => run(() => find((node) => node.nodeName === 'BUTTON' && textOf(node) === String(page)).dispatch('click')),
    enter: (update) => run(() => store.dispatch(updateUser(update))),
    chooseSource: (value) =>
      run(() => {
        const select = find((node) => node.nodeName === 'SELECT' && node.options.some((option) => option.value === 'channel'));
        select.value = value;
        select.dispatch('change');
      }),
  };
}

const found = (text, total = 1) => ({ ok: true, data: { messages: [{ ...messageAt(1, new Date(2026, 5, 26, 23, 42)), content: text }], total, page: 1, pageSize: PAGE_SIZE } });
const NOTHING = { ok: true, data: { messages: [], total: 0, page: 1, pageSize: PAGE_SIZE } };
const EMPTY = /chat-history-empty/;

test('a history that cannot be read says why and does not say that there is none', async (t) => {
  const history = await openWaiting(t);
  assert.doesNotMatch(history.text(), EMPTY);
  await history.answer({ ok: false, error: { status: 500, message: 'message:server-error' } });
  assert.deepEqual(history.dialogs, [['dialogError', 'message:server-error']]);
  assert.doesNotMatch(history.text(), EMPTY);
  await history.choose('Second');
  await history.answer(NOTHING);
  assert.match(history.text(), EMPTY);
});

test('another person has none of the messages of the one before', async (t) => {
  const history = await openWaiting(t);
  await history.answer(found('from the first'));
  assert.match(history.text(), /from the first/);
  await history.choose('Second');
  assert.doesNotMatch(history.text(), /from the first/);
  assert.doesNotMatch(history.text(), EMPTY);
  await history.answer(found('from the second'));
  assert.match(history.text(), /from the second/);
});

test('turning the page keeps the present one until the next is there', async (t) => {
  const history = await openWaiting(t);
  await history.answer(found('first page', 30));
  await history.goTo(2);
  assert.match(history.text(), /first page/);
  assert.equal(history.asked.at(-1).page, 2);
});

test('another channel begins with its first page', async (t) => {
  t.after(() => store.dispatch(updateUser({ currentServerId: null, currentChannelId: null })));
  const history = await openWaiting(t);
  await history.enter({ currentServerId: 'server', currentChannelId: 'one' });
  await history.chooseSource('channel');
  await history.answer(found('in one', 30));
  await history.goTo(3);
  await history.answer(found('in one', 30));
  await history.enter({ currentChannelId: 'two' });
  assert.deepEqual([history.asked.at(-1).channelId, history.asked.at(-1).page], ['two', 1]);
  assert.doesNotMatch(history.text(), /in one/);
});

test('the keyword takes no more than Main Service does', async (t) => {
  const history = await openWaiting(t);
  assert.equal(history.field().attributes.maxLength, '100');
});

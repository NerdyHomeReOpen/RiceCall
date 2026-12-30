import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

const STUBS = {
  'next/image': 'export default () => null;',
  '@/components/features/markdown-content': 'export default ({ markdownText }) => markdownText;',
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
const messageAt = (messageId, sentAt) => ({ messageId, content: `text ${messageId}`, sentAt: sentAt.getTime(), sender: { ...friend, properties: { nickname: null } } });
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

  const buttons = () => {
    const found = [];
    container.find((node) => void (node.nodeName === 'BUTTON' && found.push(node)));
    return found;
  };

  const pages = () => buttons().filter((node) => /^\d+$/.test(textOf(node)));

  return {
    text: () => textOf(container),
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

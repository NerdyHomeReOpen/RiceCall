// Runs the web version's real SocketManager, popup provider and direct message window in Node, on a document that only knows what React needs.
import { registerHooks } from 'node:module';
import { act, createElement } from 'react';

import { json } from './api-stubs.mjs';
import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

// The text editor needs a real browser, and the message list only has to say what it was given.
const STUBS = {
  '@tiptap/react': `export * from "${import.meta.resolve('@tiptap/react')}"; export const useEditor = () => null; export const EditorContent = () => null;`,
  'next/image': 'export default () => null;',
  '@/components/views/popups/popup-registry': 'export const buildPopup = (...args) => globalThis.directMessageStubs.buildPopup(...args);',
  '@/components/features/message-content': 'export default (props) => globalThis.directMessageStubs.MessageContent(props);',
  '@/components/layout/popup-header': 'export default () => null;',
  '@/components/features/badge-list': 'export default () => null;',
  '@/components/features/level-icon': 'export default () => null;',
  '@/components/features/unread-message-alert': 'export default ({ unreadMessageCount }) => { globalThis.directMessageStubs.unread = unreadMessageCount; return null; };',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('stub:') ? { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

const closestPopup = (node) => (!node.parentNode || node.attributes['data-popup-id'] ? node : closestPopup(node.parentNode));

// Heights of a message list 100 px high in which every message takes 40 px.
Object.defineProperty(Node.prototype, 'scrollHeight', {
  get() {
    return Math.max(100, 40 * (closestPopup(this).messages?.length ?? 0));
  },
});

Node.prototype.scrollTo = function ({ top }) {
  this.scrollTop = Math.max(0, Math.min(top, this.scrollHeight - this.clientHeight));
  this.scrolls = (this.scrolls ?? 0) + 1;
  this.dispatch('scroll');
};

process.env.MAIN_SERVICE_URL = 'https://api.example';

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const { eventEmitter } = await import('@/main/event');
const { setToken } = await import('@/api');
const webMain = await import('@/main/web');
const ipc = await import('@/main/ipc');
const { default: InAppPopupProvider } = await import('@/providers/InAppPopup');
const { default: LoadingProvider } = await import('@/providers/Loading');
const { default: SocketManager } = await import('@/providers/SocketManager');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
const { default: DirectMessage } = await import('@/components/views/popups/direct-message');
const { setUser, store } = await import('@/store');

// The bundler resolves the one require of the App, which picks the web version.
globalThis.require = () => webMain;

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
};

const popupNodes = () => {
  const nodes = [];
  document.body.find((node) => void (node.attributes['data-popup-id'] && nodes.push(node)));
  return nodes;
};

// Opens the web version for the user "me". Every read of another user waits until the test calls answer().
export async function openWeb(t) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const opened = [];
  let reads = [];
  let readCount = 0;
  let shakes = 0;
  globalThis.requestAnimationFrame = () => void shakes++;

  t.mock.method(globalThis, 'fetch', async (url) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname !== '/user') return json(200, { data: [] });
    if (searchParams.get('userId') === 'me') return json(200, { data: { userId: 'me' } });
    readCount++;

    return await new Promise((resolve) =>
      reads.push((status) => resolve(json(status, status === 200 ? { data: { userId: searchParams.get('userId'), badges: [], vip: 0 } } : { message: 'message:invalid-request' }))),
    );
  });

  globalThis.directMessageStubs = {
    unread: 0,
    buildPopup: (id, { type, data }) => {
      // A window that has its data by now was opened before.
      if (type !== 'directMessage' || !data) opened.push(id);

      return {
        id,
        type,
        getTitle: () => '',
        buttons: [],
        hideHeader: true,
        size: { width: 650, height: 550 },
        node: () => (type === 'directMessage' && data ? createElement(DirectMessage, data) : null),
      };
    },
    MessageContent: ({ messages }) => createElement('list', { ref: (node) => void (node && (closestPopup(node).messages = messages.map((message) => message.content))) }),
  };

  setToken('token');
  store.dispatch(setUser({ userId: 'me' }));
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  const children = [ContextMenuProvider, InAppPopupProvider, LoadingProvider, SoundPlayerProvider].reduceRight((child, Wrapper) => createElement(Wrapper, null, child), createElement(SocketManager));
  await act(async () => root.render(createElement(Provider, { store }, children)));

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  return {
    opened,
    reads: () => readCount,
    shakes: () => shakes,
    unread: () => globalThis.directMessageStubs.unread,
    receive: (event, ...messages) => act(async () => messages.forEach((message) => eventEmitter.emit(event, message))),
    receiveTogether: (event, ...messages) => act(async () => eventEmitter.emit(event, ...messages)),
    // Main Service answers every read that is waiting.
    answer: (status = 200) =>
      act(async () => {
        reads.splice(0).forEach((read) => read(status));
        await settle();
      }),
    open: (...args) =>
      act(async () => {
        ipc.popup.open(...args);
        await settle();
      }),
    close: (id) => act(async () => ipc.popup.close(id)),
    wait: (ms) => act(async () => t.mock.timers.tick(ms)),
    scrollBox: (userId) =>
      popupNodes()
        .find((node) => node.attributes['data-popup-id'] === `directMessage-${userId}`)
        .find((node) => node.scrolls),
    windows: () =>
      popupNodes()
        .map((node) => node.attributes['data-popup-id'])
        .filter((id) => id !== 'dialogError'),
    messages: (userId) => popupNodes().find((node) => node.attributes['data-popup-id'] === `directMessage-${userId}`)?.messages ?? null,
  };
}

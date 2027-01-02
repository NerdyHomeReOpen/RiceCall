// Draws the small windows of the App in Node, for tests that click through them.
import { registerHooks } from 'node:module';
import i18next from 'i18next';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

const STUBS = {
  'next/image': `import { createElement } from "${import.meta.resolve('react')}"; export default ({ src, alt, width, height, onClick, onMouseEnter, onMouseLeave }) => createElement('img', { src, alt, width, height, onClick, onMouseEnter, onMouseLeave });`,
  '@tiptap/react': `export * from "${import.meta.resolve('@tiptap/react')}"; export const useEditor = () => null; export const EditorContent = () => null;`,
  '@/components/features/markdown-content': `import { createElement } from "${import.meta.resolve('react')}"; export default ({ markdownText }) => createElement('div', { className: 'markdown-content' }, markdownText);`,
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => {
    if (url.startsWith('stub:')) return { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true };
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    return nextLoad(url, context);
  },
});

// What the windows ask the main process to do.
// `results` has what Main Service answers to an event, where it is not simply done.
export const calls = { sent: [], results: {}, opened: [], openedWith: [], submitted: [], closed: [], edited: [] };

const listeners = new Map();

// What the main process or another window tells the open one.
export const tell = (channel, ...args) => act(async () => listeners.get(channel)?.forEach((listener) => listener(...args)));

const questions = new Map();

// What the user confirms in a popup that the open window has asked with.
export const answer = (id, data = null) => act(async () => questions.get(id)({ data }));

window.ipcRenderer = new Proxy(
  {
    socketSend: async (event, data) => {
      calls.sent.push([event, data]);
      return calls.results[event] ?? { ok: true, data: null };
    },
    openPopup: (type, id, data) => {
      calls.opened.push(type);
      calls.openedWith.push(data);
    },
    askPopup: async (type, id, data) => {
      window.ipcRenderer.openPopup(type, id, data);
      return await new Promise((resolve) => questions.set(id, resolve));
    },
    popupSubmit: async (id, data) => {
      calls.submitted.push([id, data]);
      return true;
    },
    replyToPopup: async () => null,
    closePopup: (id) => void calls.closed.push(id),
    editText: (command) => void calls.edited.push(command),
    getEnv: () => ({ WEBSITE_PUBLIC_URL: 'https://website.example' }),
    getFontList: () => [],
    searchUser: async () => ({ ok: true, data: [] }),
    listen: (channel, listener) => {
      listeners.set(channel, (listeners.get(channel) ?? new Set()).add(listener));
      return () => listeners.get(channel).delete(listener);
    },
  },
  { get: (own, name) => own[name] ?? (String(name).startsWith('fetch') ? async () => ({ ok: true, data: [] }) : () => noop) },
);

// Node cannot read pictures, so here every file is one.
globalThis.createImageBitmap = async () => ({ close: noop });

window.electronLog = { info: noop, warn: noop, error: noop };
Object.assign(globalThis.navigator, { userAgent: 'Electron', mediaDevices: { enumerateDevices: async () => [], addEventListener: noop, removeEventListener: noop } });

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
export const { store, ...actions } = await import('@/store');
export const { getDefaultFriendGroup, getDefaultServer, getDefaultUser } = await import('@/utils/default');
const { buildPopup } = await import('@/components/views/popups/popup-registry');

// Every text is its own key, unless a test brings translations.
await i18next.init({ lng: 'cimode' });

export const textOf = (node) => node.childNodes.map(textOf).join('') || node.nodeValue || node.textContent || '';

export async function draw(t, element) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  for (const list of Object.values(calls)) list.length = 0;
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(Provider, { store }, createElement(ContextMenuProvider, null, element))));

  t.after(async () => {
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const all = (matches, parent = container) => {
    const found = [];
    parent.find((node) => void (node.nodeType === 1 && matches(node) && found.push(node)));
    return found;
  };

  const withText = (text) => all((node) => node.ownText === text);
  const field = (name) => all((node) => (node.attributes.name ?? node.name) === name)[0];

  return {
    all,
    field,
    text: () => textOf(container),
    withText,
    rightClick: (target) => act(async () => target.dispatch('contextmenu')),
    click: (target) => act(async () => (typeof target === 'string' ? withText(target)[0] : target).dispatch('click')),
    doubleClick: (target) => act(async () => target.dispatch('dblclick')),
    // The browser turns the box over before the page hears the click.
    toggle: (box) =>
      act(async () => {
        box.checked = !box.checked;
        box.dispatch('click');
      }),
    write: (name, value) =>
      act(async () => {
        field(name).value = value;
        field(name).dispatch('input');
      }),
    // `isComposing` is a press that belongs to an input method.
    press: (name, key, { isComposing = false } = {}) => act(async () => field(name).dispatch('keydown', null, { key, isComposing })),
  };
}

// A window with these records, once it has read them. `wrap` puts something around it.
export async function openWindow(t, type, records = {}, wrap = (element) => element) {
  const { toOpenData, settle } = await import('./window-records.mjs');
  const page = await draw(t, wrap(buildPopup(type, { type, data: toOpenData(type, records) }).node()));
  await act(settle);
  return page;
}

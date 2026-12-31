// Runs the real Loading provider and SocketManager in Node: the bridge to the main process and the overlay's markup are replaced.
import { registerHooks } from 'node:module';
import { act, createElement, useEffect } from 'react';

const noop = () => {};
const OVERLAY = '@/components/features/loading-overlay';

let overlay = null;
let bridge = {};

globalThis.LoadingOverlayStub = ({ loadingServerId, onClose }) => {
  useEffect(() => {
    overlay = { loadingServerId, onClose };
    return () => void (overlay = null);
  });

  return null;
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === OVERLAY ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === `stub:${OVERLAY}` ? { format: 'module', source: 'export default globalThis.LoadingOverlayStub;', shortCircuit: true } : nextLoad(url, context)),
});

// A read no test cares about answers with an empty list, and every other method only has to exist.
const ipcRenderer = new Proxy({}, { get: (_, name) => bridge[name] ?? (String(name).startsWith('fetch') ? async () => ({ ok: true, data: [] }) : noop) });

const document = { nodeType: 9, addEventListener: noop, removeEventListener: noop };
const localStorage = { getItem: () => null, setItem: noop, removeItem: noop };

const window = {
  document,
  ipcRenderer,
  localStorage,
  electronLog: { info: noop, warn: noop, error: noop },
  location: { href: 'http://localhost/' },
  addEventListener: noop,
  removeEventListener: noop,
  HTMLIFrameElement: class {},
};

class AudioStub {
  play = async () => {};
  pause = noop;
}

const globals = { window, document, localStorage, navigator: { userAgent: 'Electron', language: 'zh-TW', languages: ['zh-TW'] }, Audio: AudioStub, IS_REACT_ACT_ENVIRONMENT: true };

for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const { default: LoadingProvider, useLoading } = await import('@/providers/Loading');
const { default: SocketManager } = await import('@/providers/SocketManager');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const { clearCurrentServer, setUser, store } = await import('@/store');

// Opens the App for a user who is in no server, unless fetchMyUser says otherwise. Main Service is the test: it reads what was sent and answers with receive().
export async function openApp(t, { fetchServer = async ({ serverId }) => ({ ok: true, data: { serverId, properties: { serverPermissionLevel: 1 } } }), ...reads } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const listeners = new Map();
  const sent = [];
  const dialogs = [];
  const popups = [];
  const questions = {};
  const entries = [];
  const user = { userId: 'me', currentServerId: null, currentChannelId: null };
  let loading;

  bridge = {
    listen: (channel, callback) => {
      listeners.set(channel, (listeners.get(channel) ?? new Set()).add(callback));
      return () => listeners.get(channel).delete(callback);
    },
    // connectServer waits until the test answers it.
    socketSend: (event, payload) => {
      sent.push([event, payload]);
      if (event !== 'connectServer') return Promise.resolve({ ok: true, data: null });
      return new Promise((resolve) => entries.push({ serverId: payload.serverId, resolve }));
    },
    replyToPopup: async () => null,
    openPopup: (type, id, data) => {
      dialogs.push([type, data.message]);
      popups.push([type, data]);
    },
    askPopup: (type, id, data) => {
      bridge.openPopup(type, id, data);
      return new Promise((resolve) => (questions[id] = resolve));
    },
    logout: () => void sent.push(['logout']),
    fetchMyUser: async () => ({ ok: true, data: user }),
    fetchServer,
    ...reads,
  };

  store.dispatch(setUser(user));
  store.dispatch(clearCurrentServer());

  const Screen = () => {
    loading = useLoading();
    return null;
  };

  const root = createRoot({ nodeType: 1, tagName: 'DIV', ownerDocument: document, addEventListener: noop, removeEventListener: noop });
  const children = [createElement(SocketManager, { key: 'socket' }), createElement(Screen, { key: 'screen' })];
  await act(async () => root.render(createElement(Provider, { store }, createElement(LoadingProvider, null, createElement(SoundPlayerProvider, null, children)))));
  t.after(() => act(async () => root.unmount()));

  return {
    sent,
    dialogs,
    popups,
    // What the user does with a popup that asked something: null closes it.
    answer: (id, answer) => act(async () => questions[id](answer)),
    // Does not wait for the answer, which the test gives later.
    enter: (serverId) => act(async () => void loading.loadServer(serverId, `display-${serverId}`)),
    receive: (channel, ...args) => act(async () => listeners.get(channel)?.forEach((callback) => callback(...args))),
    // What Main Service answers to the oldest connectServer for this group.
    respond: (serverId, result) =>
      act(async () => {
        const [entry] = entries.splice(
          entries.findIndex((other) => other.serverId === serverId),
          1,
        );

        entry.resolve(result);
      }),
    close: () => act(async () => overlay.onClose()),
    wait: (ms) => act(async () => t.mock.timers.tick(ms)),
    // The display ID on the overlay, or null without one; the entry points read the same state through getIsLoading.
    loading: () => (loading.getIsLoading() ? overlay.loadingServerId : overlay),
    currentServerId: () => store.getState().currentServer.data.serverId,
  };
}

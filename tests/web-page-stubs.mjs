// Runs the web version's real main module in Node, one page load after another in the same browser tab.
import { registerHooks } from 'node:module';

import { json } from './api-stubs.mjs';
import { readHandshake } from './handshake-stub.mjs';
import './dom-stubs.mjs';

const SOURCE = new URL('../src/', import.meta.url).href;

const STUBS = {
  'socket.io-client': 'export const io = (...args) => globalThis.webPageStubs.connect(...args);',
};

// A page load starts with modules of its own: the number is handed from importer to imported file.
registerHooks({
  resolve: (specifier, context, nextResolve) => {
    const page = context.parentURL?.match(/[?&]page=\d+/)?.[0].slice(1);
    if (page && STUBS[specifier]) return { url: `stub:${specifier}`, format: 'module', shortCircuit: true };
    const resolved = nextResolve(specifier, context);
    return page && resolved.url.startsWith(SOURCE) ? { ...resolved, url: `${resolved.url.split('?')[0]}?${page}` } : resolved;
  },
  load: (url, context, nextLoad) => (url.startsWith('stub:') ? { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

Object.assign(process.env, {
  MAIN_SERVICE_URL: 'https://api.example',
  MAIN_SERVICE_WS_URL: 'https://api.example',
  MAIN_SERVICE_DEV_URL: 'https://api-dev.example',
  MAIN_SERVICE_WS_DEV_URL: 'https://api-dev.example',
  DOCS_BASE_URL: 'https://docs.example',
  DOCS_BASE_DEV_URL: 'https://docs-dev.example',
});

const noop = () => {};
const LOGIN_PATHS = ['/token/verify', '/account/login'];
export const NO_ANSWER = new TypeError('Failed to fetch');

const createStorage = (values = new Map()) => ({
  values,
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => void values.set(key, value),
  removeItem: (key) => void values.delete(key),
  key: (index) => [...values.keys()][index] ?? null,
  get length() {
    return values.size;
  },
});

const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
};

let pageCount = 0;

// requests holds every login request that Main Service got; each waits until the test answers it. connections has the token of each connection that was begun. strings answers what is asked of StaticJson.
export function openTab(t, { token = '', env = 'prod', values = new Map(), strings = async () => json(200, {}) } = {}) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const requests = [];
  const connections = [];
  const handshakes = [];
  const receivers = new Map();
  let listeners = [];

  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { origin, pathname } = new URL(url);
    if (origin.startsWith('https://docs')) return await strings(pathname);
    if (!LOGIN_PATHS.includes(pathname)) return json(200, {});
    return await new Promise((resolve, reject) => requests.push({ origin, pathname, body: JSON.parse(init.body), resolve, reject }));
  });

  globalThis.localStorage = createStorage(values);
  globalThis.sessionStorage = createStorage();
  window.addEventListener = (type, listener) => void listeners.push({ type, listener });
  window.removeEventListener = (_, listener) => void (listeners = listeners.filter((entry) => entry.listener !== listener));

  globalThis.webPageStubs = {
    connect: (_, options) => {
      const manager = { opts: options, on: noop };

      const connect = () => {
        const handshake = readHandshake(manager.opts);
        handshakes.push(handshake);
        connections.push(handshake.auth?.token);
      };

      tab.breakConnection = connect;
      return { io: manager, on: (event, listener) => void receivers.set(event, listener), emit: noop, connect, disconnect: noop };
    },
  };

  const fire = (type) => listeners.filter((entry) => entry.type === type).forEach((entry) => entry.listener({}));

  const tab = {
    requests,
    connections,
    handshakes,
    settle,
    // What Main Service sends over the connection.
    receive: (event, data) => receivers.get(event)(data),
    storedToken: () => JSON.parse(localStorage.getItem('auto-login-token') ?? '""'),
    heldToken: () => sessionStorage.getItem('login-token') ?? tab.storedToken(),
    // What another tab of the same browser does.
    storeToken: (value) => localStorage.setItem('auto-login-token', JSON.stringify(value)),
    load: async (pathname, { hasPopups = true, isListening = pathname === '/' } = {}) => {
      listeners = [];

      // Where the page sent the browser, and whether Back can return to it.
      const page = { pathname, sentTo: null, isReplaced: false, shown: [] };

      const goTo = (to, isReplaced) => Object.assign(page, { sentTo: to, isReplaced });
      window.location = { pathname, search: '', replace: (to) => goTo(to, true) };
      Object.defineProperty(window.location, 'href', { get: () => `http://localhost${pathname}`, set: (to) => goTo(to, false) });
      globalThis.location = window.location;
      const query = `page=${++pageCount}`;
      page.main = await import(`../src/main/web.ts?${query}`);
      const { loginPageDialog } = await import(`../src/main/web-store.ts?${query}`);

      // As in providers/InAppPopup.tsx, which mounts once the translations are there.
      page.mountPopups = () => {
        page.main.eventEmitter.on('open-popup', (type, _, { message }) => void page.shown.push([type, message]));
        const kept = loginPageDialog.take();
        if (kept) page.shown.push([kept.type, kept.data.message]);
      };

      // As in providers/SocketManager.tsx, which only the home page has.
      page.listen = () => page.main.startReceivingSocketEvents();

      if (hasPopups) page.mountPopups();
      if (isListening) page.listen();
      await settle();
      tab.page = page;
      return page;
    },
    // Answers the oldest request that still waits: an error stands for no answer.
    answer: async (status, body = {}) => {
      const request = requests.find((entry) => !entry.isAnswered);
      request.isAnswered = true;

      if (status instanceof Error) request.reject(status);
      else request.resolve(json(status, body));

      await settle();

      // Main Service is asked again after a 503, each time a little later.
      while (status === 503) {
        t.mock.timers.tick(10_000);
        await settle();
        const retry = requests.find((entry) => !entry.isAnswered);
        if (!retry) return;
        retry.isAnswered = true;
        retry.resolve(json(status, body));
        await settle();
      }
    },
    follow: async (options) => await tab.load(tab.page.sentTo, options),
    // Firefox and Safari end the requests before the page is gone, and a page that goes somewhere else then wins over the reload. Chrome ends them once it is gone.
    reload: async (options) => {
      const left = tab.page;
      fire('beforeunload');
      for (const request of requests.filter((entry) => !entry.isAnswered)) Object.assign(request, { isAnswered: true }).reject(NO_ANSWER);
      await settle();
      fire('pagehide');
      return await tab.load(left.sentTo ?? left.pathname, options);
    },
  };

  if (token) tab.storeToken(token);
  localStorage.setItem('env', JSON.stringify(env));
  return tab;
}

// Runs the desktop App's real main process in Node. Electron, the updater, Discord and the socket library are replaced; everything else is its own.
import { EventEmitter } from 'node:events';
import { registerHooks } from 'node:module';

const STUBS = {
  'electron': 'export const { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, net, protocol, safeStorage, session, shell, Tray } = globalThis.mainProcessStubs.electron;',
  'electron-updater': 'export default { autoUpdater: globalThis.mainProcessStubs.autoUpdater };',
  'electron-serve': 'export default () => async () => {};',
  'electron-store': 'export default globalThis.mainProcessStubs.Store;',
  'electron-log': 'export default { initialize() {}, transports: { file: {} }, functions: {} };',
  'electron-audio-loopback-josh': 'export const initMain = () => {};',
  'discord-rpc': 'export default globalThis.mainProcessStubs.DiscordRPC;',
  'socket.io-client': 'export const io = () => globalThis.mainProcessStubs.socket;',
};

const SOURCE = new URL('../src/', import.meta.url).href;

// Whether the App is quitting lives in the modules, so every start gets modules of its own: the number is handed from importer to imported file.
registerHooks({
  resolve: (specifier, context, nextResolve) => {
    const start = context.parentURL?.match(/[?&]start=\d+/)?.[0].slice(1);
    if (start && STUBS[specifier]) return { url: `stub:${specifier}?${start}`, format: 'module', shortCircuit: true };
    const resolved = nextResolve(specifier, context);
    const isOwnFile = start && resolved.url.startsWith(SOURCE) && !resolved.url.includes(start);
    return isOwnFile ? { ...resolved, url: `${resolved.url}${resolved.url.includes('?') ? '&' : '?'}${start}` } : resolved;
  },
  load: (url, context, nextLoad) => (url.startsWith('stub:') ? { format: 'module', source: STUBS[url.slice('stub:'.length, url.indexOf('?'))], shortCircuit: true } : nextLoad(url, context)),
});

const noop = () => {};

const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
};

// Any method a test does not care about exists and does nothing.
const withDefaults = (target) => new Proxy(target, { get: (object, name) => (name in object || typeof name === 'symbol' || name === 'then' ? object[name] : noop) });

function createElectron(record) {
  const windows = new Set();
  const requestHandlers = [];

  class Window extends EventEmitter {
    isShown = true;
    webContents = withDefaults(Object.assign(new EventEmitter(), { navigationHistory: { clear: noop } }));

    constructor() {
      super();
      windows.add(this);
      return withDefaults(this);
    }

    static getAllWindows = () => [...windows];
    static fromWebContents = (contents) => [...windows].find((window) => window.webContents === contents);
    show = () => void (this.isShown = true);
    showInactive = this.show;
    hide = () => void (this.isShown = false);
    isDestroyed = () => !windows.has(this);

    // As in Electron: a close can be refused, destroy cannot, and the App hears when the last window is gone.
    close = () => {
      let isPrevented = false;
      this.emit('close', { preventDefault: () => void (isPrevented = true) });
      if (!isPrevented) this.destroy();
    };

    destroy = () => {
      if (!windows.delete(this)) return;
      this.emit('closed');
      if (!windows.size) app.emit('window-all-closed');
    };
  }

  const app = Object.assign(new EventEmitter(), {
    isPackaged: false,
    commandLine: withDefaults({}),
    getAppPath: () => '/app',
    getPath: () => '/data',
    getVersion: () => '0.5.0',
    getLocale: () => 'zh-TW',
    getPreferredSystemLanguages: () => ['zh-TW'],
    requestSingleInstanceLock: () => true,
    setAsDefaultProtocolClient: noop,
    setPath: noop,
    relaunch: () => record('relaunch'),
    exit: () => record('exit'),
    quit: () => {
      let isPrevented = false;
      app.emit('before-quit', { preventDefault: () => void (isPrevented = true) });
      if (!isPrevented) record('quit');
    },
  });

  class Tray extends EventEmitter {
    static current = null;

    constructor() {
      super();
      Tray.current = this;
    }

    setImage = noop;
    setToolTip = noop;
    setContextMenu = (menu) => void (this.menu = menu);
    destroy = () => void (Tray.current = null);
  }

  return {
    app,
    BrowserWindow: Window,
    ipcMain: Object.assign(new EventEmitter(), { handle: noop }),
    Menu: { buildFromTemplate: (items) => items },
    requestHandlers,
    Tray,
    dialog: withDefaults({}),
    nativeImage: { createFromPath: noop },
    net: withDefaults({}),
    protocol: withDefaults({}),
    safeStorage: withDefaults({}),
    session: { defaultSession: { webRequest: { onBeforeSendHeaders: (...handler) => void requestHandlers.push(handler) } } },
    shell: withDefaults({}),
  };
}

let starts = 0;

// Starts the App with a user who is logged in. server and discord decide whether each of them answers, and stored is what the last run left on the disk.
export async function startApp(t, { server = 'answers', discord = 'answers', isLoggedIn = true, stored = {}, fetch = async () => Response.json({}) } = {}) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  t.mock.method(globalThis, 'fetch', fetch);
  const argv = process.argv;
  process.argv = [...argv.slice(0, 2), '--dev'];
  t.after(() => void (process.argv = argv));
  const events = [];
  const record = (event) => void events.push(event);
  const electron = createElectron(record);

  const socket = Object.assign(new EventEmitter(), {
    connected: server !== 'unreachable',
    io: Object.assign(new EventEmitter(), { opts: {} }),
    connect: noop,
    timeout: () => ({ emit: noop }),
    disconnect: () => {
      if (!socket.connected) return;
      socket.connected = false;
      record('socket closed');
    },
  });

  const receive = socket.emit.bind(socket);

  socket.emit = (event, ...args) => {
    if (event !== 'disconnectUser') return receive(event, ...args);
    record('server told');

    if (server === 'answers') {
      setImmediate(() => {
        socket.connected = false;
        record('server knows');
        receive('disconnect', 'io server disconnect');
      });
    }
  };

  const autoUpdater = withDefaults(
    Object.assign(new EventEmitter(), {
      checkForUpdates: async () => ({ isUpdateAvailable: true, updateInfo: { version: '0.6.0' } }),
      downloadUpdate: async () => void autoUpdater.emit('update-downloaded', { version: '0.6.0' }),
      quitAndInstall: () => {
        record('installer started');
        electron.app.quit();
      },
    }),
  );

  class DiscordClient {
    login = async () => this;
    setActivity = () => record('discord set');

    clearActivity = async () => {
      record('discord told');
      if (discord === 'fails') throw new Error('Could not connect');
      if (discord === 'silent') await new Promise(noop);
      record('discord cleared');
    };
  }

  class Store {
    constructor({ defaults }) {
      this.data = { ...defaults, isDisclaimerHidden: true, isAutoCheckForUpdatesEnabled: false, ...stored };
    }

    get = (key) => this.data[key];
    set = (key, value) => void (this.data[key] = value);
  }

  globalThis.mainProcessStubs = { electron, autoUpdater, Store, DiscordRPC: { register: noop, Client: DiscordClient }, socket };
  const start = `start=${++starts}`;
  const main = await import(`../src/main/electron.ts?${start}`);
  const { setToken } = await import(`../src/api/index.ts?${start}`);
  const { login: loginByHand, logout } = await import(`../src/main/auth/electron.ts?${start}`);
  const { connectSocket } = await import(`../src/main/socket/electron.ts?${start}`);
  const { runStartupUpdate } = await import(`../src/main/app-update/electron.ts?${start}`);
  electron.app.emit('ready');
  for (let i = 0; i < 200 && !main.mainWindow; i++) await new Promise((resolve) => setTimeout(resolve, 5));
  if (!main.mainWindow) throw new Error('The App did not open');
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });

  const login = () => {
    setToken('token');
    connectSocket('token');
  };

  if (isLoggedIn) login();

  return {
    events,
    app: electron.app,
    ipc: electron.ipcMain,
    requestHandlers: electron.requestHandlers,
    windows: () => electron.BrowserWindow.getAllWindows(),
    authWindow: main.authWindow,
    quitApp: main.quitApp,
    login,
    loginByHand,
    logout,
    stored: (key) => main.store.get(key),
    mainWindow: main.mainWindow,
    popups: () => main.popups,
    tray: () => electron.Tray.current,
    openStartupUpdate: async () => {
      autoUpdater.checkForUpdates = () => new Promise(noop);
      void runStartupUpdate(noop);
      await settle();
      return main.popups.appUpdate;
    },
    settle,
    wait: async (ms) => {
      t.mock.timers.tick(ms);
      await settle();
    },
  };
}

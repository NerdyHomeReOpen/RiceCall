// Runs the desktop App's real main process in Node. Electron, the updater, Discord and the socket library are replaced; everything else is its own.
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { build } from 'esbuild';

import { readHandshake } from './handshake-stub.mjs';

const STUBS = {
  'electron':
    'export const { app, BrowserWindow, clipboard, dialog, globalShortcut, ipcMain, Menu, nativeImage, net, protocol, safeStorage, screen, session, shell, Tray } = globalThis.mainProcessStubs.electron;',
  'electron-updater': 'export default { autoUpdater: globalThis.mainProcessStubs.autoUpdater };',
  'electron-serve': "export default () => async (window) => void (await window.loadURL('app://-'));",
  'electron-store': 'export default globalThis.mainProcessStubs.Store;',
  'electron-log': 'export default { initialize() {}, transports: { file: {} }, functions: {} };',
  'electron-audio-loopback-josh': 'export const initMain = () => {};',
  'discord-rpc': 'export default globalThis.mainProcessStubs.DiscordRPC;',
  'socket.io-client': 'export const io = (...args) => globalThis.mainProcessStubs.open(...args);',
};

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const ENTRY = `
  export * as main from './src/main/electron.ts';
  export * as api from './src/api/index.ts';
  export * as auth from './src/main/auth/electron.ts';
  export * as socket from './src/main/socket/electron.ts';
  export * as appUpdate from './src/main/app-update/electron.ts';
`;

// Whether the App is quitting lives in the modules, so every start runs them anew. They are put into one script for each test file, since loading a hundred files takes far longer than running them.
const { outputFiles } = await build({
  stdin: { contents: ENTRY, resolveDir: ROOT, loader: 'ts' },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'cjs',
  packages: 'external',
  tsconfig: `${ROOT}tsconfig.json`,
  define: { 'import.meta.url': '"file:///main.js"' },
  plugins: [
    {
      name: 'stubs',
      setup: ({ onResolve, onLoad }) => {
        onResolve({ filter: /.*/ }, ({ path }) => (STUBS[path] ? { path, namespace: 'stub' } : undefined));
        onLoad({ filter: /.*/, namespace: 'stub' }, ({ path }) => ({ contents: STUBS[path], loader: 'js' }));
      },
    },
  ],
});

const script = new Script(`(function (require, module, exports) {${outputFiles[0].text}\n})`, { filename: `${ROOT}main.js` });
const requireFromRoot = createRequire(`${ROOT}package.json`);

function runMainProcess() {
  const module = { exports: {} };
  script.runInThisContext()(requireFromRoot, module, module.exports);
  return module.exports;
}

export const SOCKET_RECONNECT_DELAY_MS = 1000;
const ACCELERATOR = /^((Ctrl|Shift|Alt|Cmd)\+)*([!-*,-~]|F\d+|Plus|Space|Tab|Enter|Delete|Insert|Home|End|PageUp|PageDown|Up|Down|Left|Right)$/;
const noop = () => {};

const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
};

// Any method a test does not care about exists and does nothing.
const withDefaults = (target) => new Proxy(target, { get: (object, name) => (name in object || typeof name === 'symbol' || name === 'then' ? object[name] : noop) });

// A rectangle in other units. As in Electron, every edge that does not fall on a whole number is rounded outwards.
function scaleOutwards({ x, y, width, height }, convert) {
  const [left, top, right, bottom] = [Math.floor(convert(x)), Math.floor(convert(y)), Math.ceil(convert(x + width)), Math.ceil(convert(y + height))];
  return { x: left, y: top, width: right - left, height: bottom - top };
}

// The part of each screen that windows can use, the main one first, and how many pixels a unit of Electron has.
export const screen = {
  workAreas: [],
  pixelRatio: 1,
  getAllDisplays: () => screen.workAreas.map((workArea) => ({ workArea })),
  getDisplayMatching: ({ x, width }) => ({ workArea: screen.workAreas.find((area) => x < area.x + area.width && x + width > area.x) ?? screen.workAreas[0] }),
};

function createElectron(record, folder, lastAccount, isShownInFront, takenShortcuts) {
  const windows = new Set();

  // From the back to the front, whatever the level. A new window is in front of the older ones.
  const stack = [];

  const putInFront = (window) => {
    if (stack.includes(window)) stack.splice(stack.indexOf(window), 1);
    stack.push(window);
  };

  const requestHandlers = [];
  const openedLinks = [];
  const invokeHandlers = new Map();
  const permissions = {};
  const clipboard = { formats: [], availableFormats: () => clipboard.formats };

  class Window extends EventEmitter {
    isShown = true;
    isFilling = false;
    isIconic = false;

    // What the user sees. Electron tells and takes its own units, which are not always whole pixels.
    pixels = null;

    get bounds() {
      return scaleOutwards(this.pixels, (value) => value / screen.pixelRatio);
    }

    set bounds(bounds) {
      this.pixels = scaleOutwards(bounds, (value) => value * screen.pixelRatio);
    }

    webContents = withDefaults(
      Object.assign(new EventEmitter(), {
        mainFrame: {},
        navigationHistory: { clear: noop },
        send: (...message) => this.hear(...message),
        // The App asks a page only for the account that the login page remembers.
        executeJavaScript: async () => lastAccount,
      }),
    );

    sent = [];

    // The pages that the window was told to load.
    loaded = [];

    hear = (channel) => void this.sent.push(channel);

    constructor(options) {
      super();
      this.options = options;
      const { width, height } = options;
      const [mainArea] = screen.workAreas;

      // Without a place, Electron opens a window in the middle of the main screen.
      const { x = Math.round(mainArea.x + (mainArea.width - width) / 2), y = Math.round(mainArea.y + (mainArea.height - height) / 2) } = options;

      // Electron measures the size of a new window with the scale of the main screen, wherever the window opens.
      const { scale = 1 } = screen.workAreas.find((area) => x >= area.x && x < area.x + area.width) ?? {};

      this.bounds = { x, y, width: width * scale, height: height * scale };
      this.isOnTop = !!options.alwaysOnTop;
      windows.add(this);
      putInFront(this);
      app.emit('web-contents-created', {}, this.webContents);
      return withDefaults(this);
    }

    async loadURL(url) {
      this.loaded.push(url);
    }

    static focused = null;
    static getFocusedWindow = () => Window.focused;
    static getAllWindows = () => [...windows];

    // What the user sees, from the front to the back.
    static getShownWindows = () =>
      stack
        .filter((window) => windows.has(window) && window.isVisible())
        .reverse()
        .sort((a, b) => Number(b.isOnTop) - Number(a.isOnTop));

    static fromWebContents = (webContents) => [...windows].find((window) => window.webContents === webContents) ?? null;

    show = () => {
      putInFront(this);
      this.isIconic = false;
      Window.focused = this;
      this.showInactive();
    };

    // Electron can still give the focus to a window that was hidden or minimized since.
    isFocused = () => Window.focused === this;

    // Without the focus a window appears where it is among the others, on macOS in front of them.
    showInactive = () => {
      if (isShownInFront) putInFront(this);
      this.isShown = true;
      this.emit('show');
    };

    moveTop = () => putInFront(this);

    // As on Windows: the window goes in front of the others of its new level.
    setAlwaysOnTop = (isOnTop) => {
      this.isOnTop = isOnTop;
      putInFront(this);
    };

    hide = () => void (this.isShown = false);
    isVisible = () => this.isShown && !this.isIconic;
    isMinimized = () => this.isIconic;
    getNormalBounds = () => this.bounds;
    setBounds = (bounds) => void (this.bounds = bounds);
    getBounds = () => (this.isFilling ? screen.workAreas[0] : this.isIconic ? { ...this.bounds, x: -32000, y: -32000 } : this.bounds);

    // What the user does with the frame of the window; Electron reports a change of the size and one of the place on their own.
    drag = (bounds) => {
      this.bounds = { ...this.bounds, ...bounds };
      this.reportBounds();
    };

    dragToPixels = (pixels) => {
      this.pixels = pixels;
      this.reportBounds();
    };

    reportBounds = () => {
      this.emit('resize');
      this.emit('move');
    };

    fill = (isFilling, event) => {
      if (this.isFilling === isFilling) return;
      this.isFilling = isFilling;
      this.emit('resize');
      this.emit(event);
    };

    isMaximized = () => this.isFilling && process.platform !== 'darwin';
    isFullScreen = () => this.isFilling && process.platform === 'darwin';

    // Maximizing a hidden window shows it.
    maximize = () => {
      this.isShown = true;
      this.fill(true, 'maximize');
    };

    unmaximize = () => this.fill(false, 'unmaximize');
    setFullScreen = (isFilling) => this.fill(isFilling, isFilling ? 'enter-full-screen' : 'leave-full-screen');

    minimize = () => {
      this.isIconic = true;
      this.emit('move');
    };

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
    getPath: () => folder,
    getVersion: () => '0.5.0',
    getLocale: () => 'zh-TW',
    getPreferredSystemLanguages: () => ['zh-TW'],
    requestSingleInstanceLock: () => true,
    setAsDefaultProtocolClient: noop,
    setPath: noop,
    relaunch: (options) => {
      app.relaunchedWith = options;
      record('relaunch');
    },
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

  // The names as Electron 39 knows them: it refuses a key that is taken already, and throws for a name that it does not know.
  const shortcuts = new Map();

  const globalShortcut = {
    register: (accelerator, onPress) => {
      if (!ACCELERATOR.test(accelerator)) throw new TypeError(`Error processing argument at index 0, conversion failure from ${accelerator}`);
      if (shortcuts.has(accelerator) || takenShortcuts.includes(accelerator)) return false;
      shortcuts.set(accelerator, onPress);
      return true;
    },
    unregisterAll: () => shortcuts.clear(),
  };

  return {
    app,
    BrowserWindow: Window,
    clipboard,
    globalShortcut,
    shortcuts,
    openedLinks,
    invokeHandlers,
    ipcMain: Object.assign(new EventEmitter(), { handle: (channel, handler) => void invokeHandlers.set(channel, handler) }),
    Menu: { buildFromTemplate: (items) => items },
    requestHandlers,
    Tray,
    dialog: withDefaults({}),
    nativeImage: { createFromPath: noop },
    net: withDefaults({}),
    protocol: withDefaults({}),
    safeStorage: withDefaults({}),
    screen,
    permissions,
    session: {
      defaultSession: {
        webRequest: { onBeforeSendHeaders: (...handler) => void requestHandlers.push(handler) },
        setPermissionRequestHandler: (handler) => void (permissions.request = handler),
        setPermissionCheckHandler: (handler) => void (permissions.check = handler),
      },
    },
    shell: withDefaults({ openExternal: (url) => void openedLinks.push(url) }),
  };
}

// Starts the App with a user who is logged in. server and discord decide whether each of them answers, isPageListening is false while the page of the main window still loads, stored is what the last run left in the settings, folder is where the App keeps its files, isPackaged is true for the installed App, isShownInFront is true where a window that appears without the focus comes in front of the others, as on macOS, takenShortcuts are the keys that another program has, args are what the system starts the App with.
export async function startApp(
  t,
  {
    server = 'answers',
    discord = 'answers',
    isLoggedIn = true,
    token = 'token',
    isPageListening = true,
    stored = {},
    folder = '/data',
    workAreas = [{ x: 0, y: 0, width: 1920, height: 1040 }],
    pixelRatio = 1,
    isPackaged = false,
    lastAccount = null,
    isShownInFront = false,
    takenShortcuts = [],
    args = [],
    fetch = async () => Response.json({}),
  } = {},
) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  t.mock.method(globalThis, 'fetch', fetch);
  const argv = process.argv;

  // An installed App with a profile of its own does not look for an update when it starts, as in development.
  process.argv = [...argv.slice(0, 2), isPackaged ? '--profile=test' : '--dev', ...args];

  t.after(() => void (process.argv = argv));
  const events = [];
  const record = (event) => void events.push(event);
  Object.assign(screen, { workAreas, pixelRatio });
  const electron = createElectron(record, folder, lastAccount, isShownInFront, takenShortcuts);
  electron.app.isPackaged = isPackaged;
  const handshakes = [];

  // As in Socket.IO: a connection that is lost begins again by itself, unlike one that was closed with disconnect.
  const socket = Object.assign(new EventEmitter(), {
    connected: false,
    // Whether Socket.IO connects again by itself.
    active: true,
    connections: 0,
    io: Object.assign(new EventEmitter(), {
      opts: {},
      engine: {
        close: () => {
          socket.connected = false;
          receive('disconnect', 'forced close');
          setTimeout(socket.connect, SOCKET_RECONNECT_DELAY_MS);
        },
      },
    }),
    connect: () => {
      socket.active = true;
      if (socket.connected || server === 'unreachable') return;
      socket.connected = true;
      socket.connections++;
      handshakes.push(readHandshake(socket.io.opts));
      receive('connect');
    },
    timeout: () => ({ emit: noop }),
    disconnect: () => {
      socket.active = false;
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
        socket.active = false;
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

  const open = (_, options) => {
    socket.io.opts = options;
    return socket;
  };

  globalThis.mainProcessStubs = { electron, autoUpdater, Store, DiscordRPC: { register: noop, Client: DiscordClient }, open, socket };
  const { main, api, auth, socket: socketModule, appUpdate } = runMainProcess();
  const { setToken } = api;
  const { login: loginByHand, loginToken, logout, renewToken } = auth;
  const { connectSocket } = socketModule;
  const { runStartupUpdate } = appUpdate;
  electron.app.emit('ready');
  for (let i = 0; i < 200 && !main.mainWindow; i++) await new Promise((resolve) => setTimeout(resolve, 5));
  if (!main.mainWindow) throw new Error('The App did not open');
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });

  const login = () => {
    loginToken.start(token, true);
    setToken(token);
    connectSocket();
    main.setTrayDetail(true);
  };

  // What the main window says once its page has loaded.
  const loadPage = () => electron.ipcMain.emit('start-receiving-socket-events', {});

  if (isPageListening) loadPage();
  if (isLoggedIn) login();

  return {
    events,
    app: electron.app,
    ipc: electron.ipcMain,
    invoke: async (channel, ...args) => await electron.invokeHandlers.get(channel)({}, ...args),
    invokeFrom: async (event, channel, ...args) => await electron.invokeHandlers.get(channel)(event, ...args),
    requestHandlers: electron.requestHandlers,
    permissions: electron.permissions,
    clipboard: electron.clipboard,
    shortcuts: electron.shortcuts,
    dialog: electron.dialog,
    openedLinks: electron.openedLinks,
    // The page of a small window says that it has drawn its layout.
    tellDrawn: async ({ webContents }) => {
      electron.ipcMain.emit('popup-drawn', { sender: webContents });
      await settle();
    },
    windows: () => electron.BrowserWindow.getAllWindows(),
    shownWindows: () => electron.BrowserWindow.getShownWindows(),
    // The user goes to another program.
    leaveApp: () => void (electron.BrowserWindow.focused = null),
    authWindow: main.authWindow,
    quitApp: main.quitApp,
    loadPage,
    countConnections: () => socket.connections,
    handshakes,
    // The connection is lost, and Socket.IO begins a new one.
    breakConnection: () => socket.io.engine.close(),
    // Main Service closes the connection, after which Socket.IO does not begin a new one.
    endConnection: () => {
      socket.connected = false;
      socket.active = false;
      receive('disconnect', 'io server disconnect');
    },
    login,
    loginByHand,
    logout,
    renewToken,
    stored: (key) => main.store.get(key),
    disk: () => main.store.data,
    heldToken: loginToken.get,
    // What Main Service sends over the connection.
    receive,
    mainWindow: main.mainWindow,
    popups: () => main.popups,
    createPopup: main.createPopup,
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

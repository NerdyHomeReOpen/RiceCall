// Connects windows of the desktop App to its real main process: each has the real preload script and modules of its own.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { Script, createContext } from 'node:vm';

import './dom-stubs.mjs';

const SOURCE = new URL('../src/', import.meta.url).href;
const preload = new Script(readFileSync(new URL('../src/main/preload.js', import.meta.url), 'utf8'));

// The number of the window is handed from importer to imported file.
registerHooks({
  resolve: (specifier, context, nextResolve) => {
    const resolved = nextResolve(specifier, context);
    const window = context.parentURL?.match(/[?&]window=\d+/)?.[0].slice(1);
    return window && resolved.url.startsWith(SOURCE) ? { ...resolved, url: `${resolved.url.split('?')[0]}?${window}` } : resolved;
  },
});

let windowCount = 0;

// What the screens of this window call: the actions, and ipc for what a popup does itself.
export async function connect(app, browserWindow) {
  const listeners = new Map();
  const event = () => ({ sender: browserWindow.webContents });

  const ipcRenderer = {
    on: (channel, listener) => void listeners.set(channel, [...(listeners.get(channel) ?? []), listener]),
    removeListener: (channel, listener) =>
      void listeners.set(
        channel,
        (listeners.get(channel) ?? []).filter((entry) => entry !== listener),
      ),
    removeAllListeners: (channel) => void listeners.delete(channel),
    send: (channel, ...args) => void app.ipc.emit(channel, event(), ...args),
    sendSync: (channel, ...args) => {
      const answer = event();
      app.ipc.emit(channel, answer, ...args);
      return answer.returnValue;
    },
    invoke: (channel, ...args) => app.invokeFrom(event(), channel, ...args),
  };

  browserWindow.hear = (channel, ...args) => {
    if (!browserWindow.isDestroyed()) listeners.get(channel)?.forEach((listener) => listener({}, ...args));
  };

  const exposed = {};
  preload.runInContext(createContext({ require: () => ({ ipcRenderer, contextBridge: { exposeInMainWorld: (name, api) => (exposed[name] = api) } }), console }));
  const query = `window=${++windowCount}`;
  const { modules } = await import(`../src/main/modules.ts?${query}`);

  // In Node the main process shares the globals by which this would find out where it runs.
  Object.defineProperty(modules, 'default', { value: exposed.ipcRenderer });

  // A file of the source with the modules of this window.
  const load = (file) => import(`../src/${file}?${query}`);

  return { actions: await load('actions/popup.ts'), ipc: await load('main/ipc.ts'), load };
}

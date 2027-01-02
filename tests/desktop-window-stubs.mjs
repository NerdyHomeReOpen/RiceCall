// Connects windows of the desktop App to its real main process: each has the real preload script and modules of its own.
import { readFileSync } from 'node:fs';
import { Script, createContext } from 'node:vm';

import { bundle } from './bundle.mjs';
import './dom-stubs.mjs';

const preload = new Script(readFileSync(new URL('../src/main/preload.js', import.meta.url), 'utf8'));
const OWN_FILES = ['main/modules.ts', 'actions/popup.ts', 'main/ipc.ts'];

// Gives a function that connects a window. `files` are more files of the source that the test takes from its windows.
export async function prepareWindows(files = [], stubs = {}) {
  const loadWindow = await bundle([...OWN_FILES, ...files], stubs);

  // What the screens of this window call: the actions, and ipc for what a popup does itself.
  return (app, browserWindow) => connectWindow(loadWindow(), app, browserWindow);
}

function connectWindow(loaded, app, browserWindow) {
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

  // In Node the main process shares the globals by which this would find out where it runs.
  Object.defineProperty(loaded['main/modules.ts'].modules, 'default', { value: exposed.ipcRenderer });

  return { actions: loaded['actions/popup.ts'], ipc: loaded['main/ipc.ts'], loaded };
}

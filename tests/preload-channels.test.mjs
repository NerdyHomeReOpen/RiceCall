import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Script, createContext } from 'node:vm';

const PRELOAD = new URL('../src/main/preload.js', import.meta.url);

// Runs the real preload script with a stand-in for electron.
function loadPreload() {
  const calls = [];
  const exposed = {};
  const record = (method) => (channel) => void calls.push([method, channel]);
  const ipcRenderer = Object.fromEntries(['on', 'removeListener', 'removeAllListeners', 'send', 'sendSync', 'invoke'].map((method) => [method, record(method)]));
  const electron = { ipcRenderer, contextBridge: { exposeInMainWorld: (name, api) => (exposed[name] = api) } };
  const context = createContext({ require: () => electron });
  new Script(readFileSync(PRELOAD, 'utf8')).runInContext(context);
  return { calls, bridge: exposed.ipcRenderer };
}

const noop = () => {};

test('listed channels reach the main process', () => {
  const { bridge, calls } = loadPreload();
  bridge.socketSend('editUser', {});
  bridge.socketEmit('getShowViewer', {});
  bridge.listen('userUpdate', noop)();

  assert.deepEqual(calls, [
    ['invoke', 'editUser'],
    ['invoke', 'getShowViewer'],
    ['on', 'userUpdate'],
    ['removeListener', 'userUpdate'],
  ]);
});

test('a channel outside the lists is refused', () => {
  const { bridge, calls } = loadPreload();

  for (const channel of ['not-a-channel', 'user-update', '']) {
    const refused = { message: `Channel is not allowed: ${channel}` };
    assert.throws(() => bridge.socketSend(channel), refused);
    assert.throws(() => bridge.socketEmit(channel), refused);
    assert.throws(() => bridge.listen(channel, noop), refused);
  }

  assert.deepEqual(calls, []);
});

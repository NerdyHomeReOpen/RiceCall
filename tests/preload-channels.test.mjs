import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { Script, createContext } from 'node:vm';

const { EMIT_EVENTS, ON_EVENTS, SEND_EVENTS } = await import('@/configs/socket');
const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));

const source = readdirSync(SRC_DIR, { recursive: true })
  .filter((file) => /\.tsx?$/.test(file))
  .map((file) => readFileSync(join(SRC_DIR, file), 'utf8'))
  .join('\n');

const literals = (pattern) => [...source.matchAll(pattern)].map((match) => match[1]);
const LISTENED = new Set([...SEND_EVENTS, ...literals(/\.listen\(\s*'([^']+)'/g), ...literals(/\bipc\.socket\.on\(\s*'([^']+)'/g)]);

// Runs the real preload script with a stand-in for electron.
function loadPreload() {
  const calls = [];
  const exposed = {};
  const record = (method) => (channel) => void calls.push([method, channel]);
  const ipcRenderer = Object.fromEntries(['on', 'removeListener', 'removeAllListeners', 'send', 'sendSync', 'invoke'].map((method) => [method, record(method)]));
  const electron = { ipcRenderer, contextBridge: { exposeInMainWorld: (name, api) => (exposed[name] = api) } };
  const context = createContext({ require: () => electron });
  new Script(readFileSync(join(SRC_DIR, 'main/preload.js'), 'utf8')).runInContext(context);

  // The channel lists are top-level constants of the script, which later scripts in the same context can read.
  const list = (name) => [...new Script(name).runInContext(context)].sort();

  return { calls, bridge: exposed.ipcRenderer, list };
}

const noop = () => {};

test('the preload script forwards exactly the socket events of the socket config', () => {
  const { list } = loadPreload();
  assert.deepEqual(list('SOCKET_SEND_CHANNELS'), [...ON_EVENTS].sort());
  assert.deepEqual(list('SOCKET_EMIT_CHANNELS'), [...EMIT_EVENTS].sort());
});

test('the preload script listens on exactly the channels the screens use', () => {
  const { list } = loadPreload();
  assert.deepEqual(list('LISTEN_CHANNELS'), [...LISTENED].sort());
});

// A new dynamic channel has to be allowed in the preload script first, then added here.
test('popup-submit is the only channel name built at runtime', () => {
  const names = new Set(literals(/modules\.default\.(?:listen|eventEmitter\.removeAllListeners)\(\s*`([^`]+)`/g));
  assert.deepEqual([...names], ['popup-submit-${popupId}']);
});

test('listed channels reach the main process', () => {
  const { bridge, calls } = loadPreload();
  bridge.socketSend('editUser', {});
  bridge.socketEmit('getShowViewer', {});
  bridge.listen('userUpdate', noop)();
  bridge.listen('popup-submit-dialogInfo', noop);
  bridge.eventEmitter.removeAllListeners('popup-submit-dialogInfo');

  assert.deepEqual(calls, [
    ['send', 'editUser'],
    ['invoke', 'getShowViewer'],
    ['on', 'userUpdate'],
    ['removeListener', 'userUpdate'],
    ['on', 'popup-submit-dialogInfo'],
    ['removeAllListeners', 'popup-submit-dialogInfo'],
  ]);
});

test('a channel outside the lists is refused', () => {
  const { bridge, calls } = loadPreload();

  for (const channel of ['not-a-channel', 'user-update', '']) {
    const refused = { message: `Channel is not allowed: ${channel}` };
    assert.throws(() => bridge.socketSend(channel), refused);
    assert.throws(() => bridge.socketEmit(channel), refused);
    assert.throws(() => bridge.listen(channel, noop), refused);
    assert.throws(() => bridge.eventEmitter.removeAllListeners(channel), refused);
  }

  assert.throws(() => bridge.eventEmitter.removeAllListeners('userUpdate'), { message: 'Channel is not allowed: userUpdate' });
  assert.deepEqual(calls, []);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { json } from './api-stubs.mjs';
import './dom-stubs.mjs';

process.env.MAIN_SERVICE_URL = 'https://api.example';
process.env.MAIN_SERVICE_WS_URL = 'http://127.0.0.1:1';

function createStorage() {
  const stored = new Map();
  return { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value), removeItem: (key) => stored.delete(key) };
}

globalThis.localStorage = createStorage();
globalThis.sessionStorage = createStorage();

const webMain = await import('@/main/web');
const { setToken } = await import('@/api');
const { LoginPageDialog, loginPageDialog } = await import('@/main/web-store');
const REFUSED = { status: 400, message: 'message:version-too-low' };
const EXPECTED = { message: 'message:web-version-too-low', parameter: {} };

// Main Service refuses the version of every request; opened holds the popups that the page was asked to show.
function openPage(t) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, () => {});
  t.mock.method(globalThis, 'fetch', async () => json(REFUSED.status, { message: REFUSED.message }));
  const opened = [];
  const open = (type, id, data) => void opened.push({ type, data });
  webMain.eventEmitter.on('open-popup', open);

  t.after(() => {
    webMain.eventEmitter.off('open-popup', open);
    webMain.disconnectSocket();
    loginPageDialog.isLeaving = false;
    setToken('');
  });

  return opened;
}

test('a request refused for its version asks to reload the page', async (t) => {
  const opened = openPage(t);
  setToken('token');
  const result = await webMain.fetchFriends({ userId: 'me' });
  assert.equal(result.error.message, REFUSED.message);
  assert.deepEqual(opened, [{ type: 'dialogAlert', data: EXPECTED }]);
});

test('a connection refused for its version asks to reload the page', (t) => {
  const opened = openPage(t);
  setToken('token');
  webMain.connectSocket();
  webMain.socket.emitReserved('connect_error', Object.assign(new Error(REFUSED.message), { data: REFUSED }));
  assert.deepEqual(opened, [{ type: 'dialogAlert', data: EXPECTED }]);
});

test('an automatic login refused for its version asks once, on the login page', async (t) => {
  const opened = openPage(t);
  webMain.loginToken.start('token', true);
  await webMain.autoLogin('token');
  assert.deepEqual(opened, []);
  assert.deepEqual(new LoginPageDialog().take(), { type: 'dialogAlert', data: EXPECTED });
  assert.equal(new LoginPageDialog().take(), null);
});

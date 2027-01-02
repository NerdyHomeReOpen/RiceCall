import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createSafeStorage, createStore, untouchableSafeStorage } from './accounts-stubs.mjs';
import { startApp } from './main-process-stubs.mjs';

const REMEMBERED = { isAutoLoginEnabled: false, rememberAccount: true };
const loginPage = {};
const otherWindow = {};

let run = 0;

// Each start loads the handlers anew, the way opening the App does.
async function openApp(t, { platform, store, safeStorage = createSafeStorage() }) {
  const listeners = {};
  const broadcasts = [];

  globalThis.accountStubs = {
    ipcMain: { on: (channel, listener) => (listeners[channel] = listener) },
    safeStorage,
    store,
    broadcast: (channel, data) => broadcasts.push([channel, structuredClone(data)]),
    authWindow: { webContents: loginPage },
  };

  const original = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { ...original, value: platform });
  t.after(() => Object.defineProperty(process, 'platform', original));
  run += 1;
  const { convertSavedPasswords, registerAccountHandlers } = await import(`@/main/accounts/electron?run=${run}`);
  convertSavedPasswords();
  registerAccountHandlers();

  return {
    broadcasts,
    send: (channel, ...args) => listeners[channel]({ sender: loginPage }, ...args),
    ask: (channel, args = [], sender = loginPage) => {
      const event = { sender };
      listeners[channel](event, ...args);
      return event.returnValue;
    },
  };
}

test('a remembered password is saved encrypted and fills the login page after a restart', async (t) => {
  const store = createStore({});
  const app = await openApp(t, { platform: 'win32', store });
  app.send('add-account', 'alice', { ...REMEMBERED, password: 'alice-secret' });
  assert.doesNotMatch(store.text(), /alice-secret/);
  const reopened = await openApp(t, { platform: 'win32', store });
  assert.equal(reopened.ask('get-account-password', ['alice']), 'alice-secret');
  assert.deepEqual(reopened.ask('get-accounts'), { alice: REMEMBERED });
});

test('a password saved as typed is converted at startup and still fills the login page', async (t) => {
  const store = createStore({ alice: { ...REMEMBERED, password: 'alice-secret' } });
  const app = await openApp(t, { platform: 'win32', store });
  assert.doesNotMatch(store.text(), /alice-secret/);
  assert.equal(app.ask('get-account-password', ['alice']), 'alice-secret');
});

test('windows are told about account changes without any password', async (t) => {
  const store = createStore({ bob: { ...REMEMBERED, password: 'bob-secret' } });
  const app = await openApp(t, { platform: 'win32', store });
  app.send('add-account', 'alice', { ...REMEMBERED, password: 'alice-secret' });
  app.send('delete-account', 'bob');

  assert.deepEqual(app.broadcasts, [
    ['accounts', { bob: REMEMBERED, alice: REMEMBERED }],
    ['accounts', { alice: REMEMBERED }],
  ]);

  assert.deepEqual(Object.keys(store.get()), ['alice']);
});

test('only the login page is given a password', async (t) => {
  const app = await openApp(t, { platform: 'win32', store: createStore({ alice: { ...REMEMBERED, password: 'alice-secret' } }) });
  assert.equal(app.ask('get-account-password', ['alice'], otherWindow), '');
  assert.equal(app.ask('get-account-password', ['alice']), 'alice-secret');
});

test('an account without a readable password leaves the field empty', async (t) => {
  t.mock.method(console, 'error', () => {});
  const store = createStore({ alice: REMEMBERED, bob: { ...REMEMBERED, encryptedPassword: 'ZGFtYWdlZA==' } });
  const app = await openApp(t, { platform: 'win32', store });
  for (const account of ['alice', 'bob', 'nobody', 'constructor']) assert.equal(app.ask('get-account-password', [account]), '', account);
  assert.deepEqual(app.ask('get-accounts'), { alice: REMEMBERED, bob: REMEMBERED });
});

test('macOS remembers the account only and never touches safeStorage', async (t) => {
  const store = createStore({ alice: { ...REMEMBERED, password: 'alice-secret' } });
  const app = await openApp(t, { platform: 'darwin', store, safeStorage: untouchableSafeStorage });
  app.send('add-account', 'bob', { ...REMEMBERED, password: 'bob-secret' });
  assert.equal(app.ask('get-account-password', ['bob']), '');
  assert.deepEqual(store.get(), { alice: REMEMBERED, bob: REMEMBERED });
});

test('the App keeps no password from an older version in plain text', async (t) => {
  const app = await startApp(t, { stored: { accounts: { alice: { ...REMEMBERED, password: 'alice-secret' } } } });
  assert.doesNotMatch(JSON.stringify(app.stored('accounts')), /alice-secret/);
  assert.deepEqual(Object.keys(app.stored('accounts')), ['alice']);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { captureErrors, createStore } from './accounts-stubs.mjs';

const { convertAccounts, toAccountList } = await import('@/main/accounts/saved-accounts');
const encrypt = (password) => Buffer.from(password).toString('hex');

// What 0.5.0 left in config.json.
const saved = () => ({
  alice: { isAutoLoginEnabled: true, rememberAccount: true, password: 'alice-secret' },
  bob: { isAutoLoginEnabled: false, rememberAccount: true, password: 'bob-secret' },
});

const ALICE = { isAutoLoginEnabled: true, rememberAccount: true };
const BOB = { isAutoLoginEnabled: false, rememberAccount: true };

test('passwords saved as typed are encrypted, and the accounts keep their check marks', () => {
  const store = createStore(saved());
  convertAccounts(store, encrypt);

  assert.deepEqual(store.get(), {
    alice: { ...ALICE, encryptedPassword: encrypt('alice-secret') },
    bob: { ...BOB, encryptedPassword: encrypt('bob-secret') },
  });
});

test('without encryption the passwords are removed, and the accounts keep their check marks', () => {
  const store = createStore(saved());
  convertAccounts(store, () => null);
  assert.deepEqual(store.get(), { alice: ALICE, bob: BOB });
});

test('one password that cannot be encrypted leaves its account without one', () => {
  const store = createStore(saved());
  convertAccounts(store, (password) => (password === 'bob-secret' ? null : encrypt(password)));
  assert.deepEqual(store.get(), { alice: { ...ALICE, encryptedPassword: encrypt('alice-secret') }, bob: BOB });
});

test('all accounts are converted in one write, and converting again changes nothing', () => {
  const store = createStore(saved());
  convertAccounts(store, encrypt);
  const text = store.text();
  assert.equal(store.writes(), 1);
  convertAccounts(store, () => assert.fail('nothing is left to encrypt'));
  assert.equal(store.writes(), 1);
  assert.equal(store.text(), text);
});

test('no saved accounts means nothing to convert', () => {
  const store = createStore({});
  convertAccounts(store, encrypt);
  assert.equal(store.writes(), 0);
});

test('a failed write keeps the saved accounts, and the next start converts them', (t) => {
  const logged = captureErrors(t);
  const store = createStore(saved());

  const locked = {
    get: store.get,
    set: () => {
      throw new Error('EPERM: operation not permitted');
    },
  };

  convertAccounts(locked, encrypt);
  assert.deepEqual(store.get(), saved());
  assert.equal(logged.length, 1);
  assert.doesNotMatch(logged[0], /secret/);
  convertAccounts(store, encrypt);
  assert.doesNotMatch(store.text(), /secret/);
  assert.deepEqual(Object.keys(store.get()), ['alice', 'bob']);
});

test('the account list carries the check marks and no password', () => {
  assert.deepEqual(toAccountList({ ...saved(), carol: { ...BOB, encryptedPassword: 'c2VjcmV0' } }), { alice: ALICE, bob: BOB, carol: BOB });
});

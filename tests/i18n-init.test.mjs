import assert from 'node:assert/strict';
import { test } from 'node:test';

const store = new Map([['i18n-cache:zh-TW:app', '{"hello":"cached"}']]);

globalThis.window = {};

globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, value),
  removeItem: (key) => store.delete(key),
  key: (index) => [...store.keys()][index] ?? null,
  get length() {
    return store.size;
  },
};

const { initI18n, t } = await import('@/i18n');
const fetchedNamespaces = [];

let manifestCalls = 0;

const source = {
  getManifest: async () => {
    manifestCalls++;
    return { ok: false, error: { status: 0, message: 'message:service-unavailable' } };
  },
  getLocale: async (locale, namespace) => {
    fetchedNamespaces.push(namespace);
    return namespace === 'rpc' ? { ok: false, error: { status: 0, message: 'message:service-unavailable' } } : { ok: true, data: { key: 'fresh' } };
  },
};

const ready = initI18n(source);

await ready;

test('a failed manifest keeps the cached strings', () => {
  assert.equal(t('hello'), 'cached');
  assert.equal(fetchedNamespaces.includes('app'), false);
});

test('fetched strings are cached and failed ones are not', () => {
  assert.equal(store.has('i18n-cache:zh-TW:message'), true);
  assert.equal(store.has('i18n-cache:zh-TW:rpc'), false);
});

test('a second init returns the first promise', () => {
  assert.equal(initI18n(source), ready);
  assert.equal(manifestCalls, 1);
});

// A source that rejects is not expected, but ipc rejects when a handler is missing; each case starts i18n again on a fresh copy of the module.
async function startAgain(name, source) {
  store.clear();
  store.set('i18n-cache:zh-TW:app', '{"hello":"cached"}');
  const { initI18n: initAgain } = await import(`@/i18n?${name}`);
  await initAgain(source);
}

test('a rejected manifest keeps the cached strings and i18n still starts', async () => {
  const requested = [];

  await startAgain('rejected-manifest', {
    getManifest: () => Promise.reject(new Error('No handler registered')),
    getLocale: async (locale, namespace) => (requested.push(namespace), { ok: true, data: { key: 'fresh' } }),
  });

  assert.equal(t('hello'), 'cached');
  assert.equal(requested.includes('app'), false);
  assert.equal(store.get('i18n-cache:zh-TW:app'), '{"hello":"cached"}');
});

test('a rejected locale file is not cached and i18n still starts', async () => {
  await startAgain('rejected-locale', {
    getManifest: async () => ({ ok: false, error: { status: 0, message: 'message:service-unavailable' } }),
    getLocale: async (locale, namespace) => (namespace === 'rpc' ? Promise.reject(new Error('No handler registered')) : { ok: true, data: { key: 'fresh' } }),
  });

  assert.equal(t('hello'), 'cached');
  assert.equal(store.has('i18n-cache:zh-TW:rpc'), false);
  assert.equal(store.has('i18n-cache:zh-TW:message'), true);
});

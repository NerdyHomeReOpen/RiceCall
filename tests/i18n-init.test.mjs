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
  getLocale: async ({ namespace }) => {
    fetchedNamespaces.push(namespace);
    return namespace === 'rpc' ? { ok: false, error: { status: 0, message: 'message:service-unavailable' } } : { ok: true, data: { strings: { key: 'fresh' }, isMismatched: false } };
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
async function startAgain(name, source, kept = { 'i18n-cache:zh-TW:app': '{"hello":"cached"}' }) {
  store.clear();
  for (const [key, value] of Object.entries(kept)) store.set(key, value);
  const { initI18n: initAgain } = await import(`@/i18n?${name}`);
  await initAgain(source);
}

test('a rejected manifest keeps the cached strings and i18n still starts', async () => {
  const requested = [];

  await startAgain('rejected-manifest', {
    getManifest: () => Promise.reject(new Error('No handler registered')),
    getLocale: async ({ namespace }) => (requested.push(namespace), { ok: true, data: { strings: { key: 'fresh' }, isMismatched: false } }),
  });

  assert.equal(t('hello'), 'cached');
  assert.equal(requested.includes('app'), false);
  assert.equal(store.get('i18n-cache:zh-TW:app'), '{"hello":"cached"}');
});

test('a rejected locale file is not cached and i18n still starts', async () => {
  await startAgain('rejected-locale', {
    getManifest: async () => ({ ok: false, error: { status: 0, message: 'message:service-unavailable' } }),
    getLocale: async ({ namespace }) => (namespace === 'rpc' ? Promise.reject(new Error('No handler registered')) : { ok: true, data: { strings: { key: 'fresh' }, isMismatched: false } }),
  });

  assert.equal(t('hello'), 'cached');
  assert.equal(store.has('i18n-cache:zh-TW:rpc'), false);
  assert.equal(store.has('i18n-cache:zh-TW:message'), true);
});

// A host whose files change while the App is used; `sent` is what it sends at the moment, which can be older than its manifest.
function createHost(manifest) {
  const host = { manifest, sent: 'old', requested: [] };

  host.source = {
    getManifest: async () => host.manifest,
    getLocale: async (request) => {
      host.requested.push(request);
      const isMismatched = !!request.sha256 && request.sha256 !== `sha of ${host.sent}`;
      return { ok: true, data: { strings: { hello: host.sent }, isMismatched } };
    },
  };

  return host;
}

const KEPT = { 'i18n-version': 'v1', 'i18n-cache:zh-TW:app': '{"hello":"old"}' };
const NEW_MANIFEST = { ok: true, data: { version: 'v2', files: [{ path: 'locales/zh-TW/app.json', sha256: 'sha of new' }] } };
const appRequests = (host) => host.requested.filter(({ namespace }) => namespace === 'app');

test('strings from before an update are used once, and asked for again at the next start until the new ones arrive', async () => {
  const host = createHost(NEW_MANIFEST);
  await startAgain('update-1', host.source, KEPT);
  assert.equal(t('hello'), 'old');
  assert.equal(store.has('i18n-cache:zh-TW:app'), false);
  assert.equal(store.get('i18n-version'), 'v2');
  await startAgain('update-2', host.source, Object.fromEntries(store));
  assert.equal(t('hello'), 'old');
  assert.equal(store.has('i18n-cache:zh-TW:app'), false);
  host.sent = 'new';
  await startAgain('update-3', host.source, Object.fromEntries(store));
  assert.equal(t('hello'), 'new');
  assert.equal(store.get('i18n-cache:zh-TW:app'), '{"hello":"new"}');
  assert.equal(appRequests(host).length, 3);
  host.requested = [];
  await startAgain('update-4', host.source, Object.fromEntries(store));
  assert.equal(t('hello'), 'new');
  assert.deepEqual(appRequests(host), []);
});

test('each file is asked for with the checksum of the manifest', async () => {
  const host = createHost(NEW_MANIFEST);
  await startAgain('checksums', host.source, KEPT);
  assert.deepEqual(appRequests(host), [{ locale: 'zh-TW', namespace: 'app', sha256: 'sha of new' }]);
  assert.deepEqual(host.requested.find(({ namespace }) => namespace === 'rpc').sha256, undefined);
});

for (const [name, manifest] of Object.entries({
  'cannot be read': { ok: false, error: { status: 404, message: 'message:service-unavailable' } },
  'lists no files': { ok: true, data: { version: 'v2' } },
  'does not list the file': { ok: true, data: { version: 'v2', files: [{ path: 'locales/en-US/app.json', sha256: 'sha of new' }] } },
  'is damaged': { ok: true, data: { version: 'v2', files: [null, 'locales/zh-TW/app.json', { path: 'locales/zh-TW/app.json' }] } },
  'has another shape': { ok: true, data: { version: 'v2', files: { 'locales/zh-TW/app.json': 'sha of new' } } },
})) {
  test(`strings are kept as they come when the manifest ${name}`, async () => {
    const host = createHost(manifest);
    await startAgain(`manifest-${name}`, host.source, {});
    assert.equal(t('hello'), 'old');
    assert.equal(store.get('i18n-cache:zh-TW:app'), '{"hello":"old"}');
  });
}

test('without a network the App starts with the strings it kept', async () => {
  const failure = { ok: false, error: { status: 0, message: 'message:service-unavailable' } };
  await startAgain('offline', { getManifest: async () => failure, getLocale: async () => failure }, KEPT);
  assert.equal(t('hello'), 'old');
  assert.equal(store.get('i18n-cache:zh-TW:app'), '{"hello":"old"}');
});

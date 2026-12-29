import assert from 'node:assert/strict';
import { test } from 'node:test';
import { t } from 'i18next';

const { LocaleFiles } = await import('@/main/i18n/locale-files');
const { startI18n } = await import('@/utils/i18n');
const FAILURE = { ok: false, error: { status: 0, message: 'message:service-unavailable' } };
const KEPT = { 'i18n-version': 'v1', 'i18n-cache:zh-TW:app': '{"hello":"old"}' };
const NEW_MANIFEST = { ok: true, data: { version: 'v2', files: [{ path: 'locales/zh-TW/app.json', sha256: 'sha of new' }] } };
const APP = { locale: 'zh-TW', namespace: 'app' };

function createStorage(kept) {
  const values = new Map(Object.entries(kept));

  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
    keys: () => [...values.keys()],
  };
}

// A host whose files change while the App is used; `sent` is what it sends at the moment, which can be older than its manifest.
function createHost(manifest) {
  const host = { manifest, sent: 'old', requested: [], manifestReads: 0 };

  host.source = {
    getManifest: async () => {
      host.manifestReads++;
      return await host.manifest;
    },
    getLocale: async (request) => {
      host.requested.push(request);
      const isMismatched = !!request.sha256 && request.sha256 !== `sha of ${host.sent}`;
      return { ok: true, data: { strings: { hello: host.sent }, isMismatched } };
    },
  };

  return host;
}

const appRequests = (host) => host.requested.filter(({ namespace }) => namespace === 'app');

// What happens every time the App starts: it knows only what the last run kept, and asks for every file of the language.
async function start(t, source, kept = {}) {
  t.mock.method(console, 'warn', () => {});
  const storage = createStorage(kept);
  const files = new LocaleFiles(storage, { getBaseUrl: () => 'https://docs.example', ...source });
  await startI18n('zh-TW', (request) => files.read(request));
  return { files, kept: storage.values };
}

test('a failed manifest keeps the cached strings', async (context) => {
  const host = createHost(FAILURE);
  await start(context, host.source, { 'i18n-cache:zh-TW:app': '{"hello":"cached"}' });
  assert.equal(t('hello'), 'cached');
  assert.deepEqual(appRequests(host), []);
});

test('fetched strings are cached and failed ones are not', async (context) => {
  const { kept } = await start(context, {
    getManifest: async () => FAILURE,
    getLocale: async ({ namespace }) => (namespace === 'rpc' ? FAILURE : { ok: true, data: { strings: { key: 'fresh' }, isMismatched: false } }),
  });

  assert.equal(kept.has('i18n-cache:zh-TW:message'), true);
  assert.equal(kept.has('i18n-cache:zh-TW:rpc'), false);
});

test('the manifest is read once, however many files are asked for', async (context) => {
  for (const manifest of [NEW_MANIFEST, FAILURE]) {
    const host = createHost(manifest);
    const { files } = await start(context, host.source);
    await files.read({ locale: 'en-US', namespace: 'app' });
    assert.ok(host.requested.length > 1);
    assert.equal(host.manifestReads, 1);
  }
});

// A source that rejects is not expected, but it must not keep the App from starting.
test('a rejected manifest keeps the cached strings and i18n still starts', async (context) => {
  const host = createHost(FAILURE);
  const { kept } = await start(context, { ...host.source, getManifest: () => Promise.reject(new Error('No answer')) }, { 'i18n-cache:zh-TW:app': '{"hello":"cached"}' });
  assert.equal(t('hello'), 'cached');
  assert.deepEqual(appRequests(host), []);
  assert.equal(kept.get('i18n-cache:zh-TW:app'), '{"hello":"cached"}');
});

test('a rejected locale file is not cached and i18n still starts', async (context) => {
  const source = {
    getManifest: async () => FAILURE,
    getLocale: async ({ namespace }) => (namespace === 'rpc' ? Promise.reject(new Error('No answer')) : { ok: true, data: { strings: { key: 'fresh' }, isMismatched: false } }),
  };

  const { files, kept } = await start(context, source, { 'i18n-cache:zh-TW:app': '{"hello":"cached"}' });
  assert.equal(t('hello'), 'cached');
  assert.equal(kept.has('i18n-cache:zh-TW:rpc'), false);
  assert.equal(kept.has('i18n-cache:zh-TW:message'), true);
  assert.deepEqual(await files.read({ locale: 'zh-TW', namespace: 'rpc' }), { ok: false, error: { status: 0, message: 'No answer' } });
});

test('strings from before an update are used once, and asked for again at the next start until the new ones arrive', async (context) => {
  const host = createHost(NEW_MANIFEST);
  let { kept } = await start(context, host.source, KEPT);
  assert.equal(t('hello'), 'old');
  assert.equal(kept.has('i18n-cache:zh-TW:app'), false);
  assert.equal(kept.get('i18n-version'), 'v2');
  ({ kept } = await start(context, host.source, Object.fromEntries(kept)));
  assert.equal(t('hello'), 'old');
  assert.equal(kept.has('i18n-cache:zh-TW:app'), false);
  host.sent = 'new';
  ({ kept } = await start(context, host.source, Object.fromEntries(kept)));
  assert.equal(t('hello'), 'new');
  assert.equal(kept.get('i18n-cache:zh-TW:app'), '{"hello":"new"}');
  assert.equal(appRequests(host).length, 3);
  host.requested = [];
  await start(context, host.source, Object.fromEntries(kept));
  assert.equal(t('hello'), 'new');
  assert.deepEqual(appRequests(host), []);
});

test('each file is asked for with the checksum of the manifest', async (context) => {
  const host = createHost(NEW_MANIFEST);
  await start(context, host.source, KEPT);
  assert.deepEqual(appRequests(host), [{ ...APP, sha256: 'sha of new' }]);
  assert.deepEqual(host.requested.find(({ namespace }) => namespace === 'rpc').sha256, undefined);
});

for (const [name, manifest] of Object.entries({
  'cannot be read': { ok: false, error: { status: 404, message: 'message:service-unavailable' } },
  'lists no files': { ok: true, data: { version: 'v2' } },
  'does not list the file': { ok: true, data: { version: 'v2', files: [{ path: 'locales/en-US/app.json', sha256: 'sha of new' }] } },
  'is damaged': { ok: true, data: { version: 'v2', files: [null, 'locales/zh-TW/app.json', { path: 'locales/zh-TW/app.json' }] } },
  'has another shape': { ok: true, data: { version: 'v2', files: { 'locales/zh-TW/app.json': 'sha of new' } } },
})) {
  test(`strings are kept as they come when the manifest ${name}`, async (context) => {
    const { kept } = await start(context, createHost(manifest).source);
    assert.equal(t('hello'), 'old');
    assert.equal(kept.get('i18n-cache:zh-TW:app'), '{"hello":"old"}');
  });
}

test('without a network the App starts with the strings it kept', async (context) => {
  const { kept } = await start(context, { getManifest: async () => FAILURE, getLocale: async () => FAILURE }, KEPT);
  assert.equal(t('hello'), 'old');
  assert.equal(kept.get('i18n-cache:zh-TW:app'), '{"hello":"old"}');
});

test('a manifest without a version leaves what is kept alone', async (context) => {
  const { kept } = await start(context, createHost({ ok: true, data: {} }).source, KEPT);
  assert.equal(t('hello'), 'old');
  assert.equal(kept.get('i18n-version'), 'v1');
});

test('kept strings that are damaged are asked for again', async (context) => {
  const host = createHost(FAILURE);
  const { kept } = await start(context, host.source, { 'i18n-cache:zh-TW:app': '{"hello":' });
  assert.equal(appRequests(host).length, 1);
  assert.equal(kept.get('i18n-cache:zh-TW:app'), '{"hello":"old"}');
});

const createFiles = (context, source, kept = {}) => {
  context.mock.method(console, 'warn', () => {});
  const storage = createStorage(kept);
  return Object.assign(new LocaleFiles(storage, { getBaseUrl: () => 'https://docs.example', ...source }), { kept: storage.values });
};

test('two windows that want the same file at the same time download it once, and a third one later does not either', async (context) => {
  const host = createHost(FAILURE);
  const files = createFiles(context, host.source);
  const expected = { ok: true, data: { hello: 'old' } };
  assert.deepEqual(await Promise.all([files.read(APP), files.read(APP)]), [expected, expected]);
  assert.deepEqual(await files.read(APP), expected);
  assert.equal(host.requested.length, 1);
  await files.read({ ...APP, locale: 'en-US' });
  assert.equal(host.requested.length, 2);
});

test('a file that failed for one window is there for the next one, once it can be read', async (context) => {
  const host = createHost(FAILURE);
  let isOnline = false;
  const files = createFiles(context, { ...host.source, getLocale: async (request) => (isOnline ? await host.source.getLocale(request) : FAILURE) });
  assert.deepEqual(await Promise.all([files.read(APP), files.read(APP)]), [FAILURE, FAILURE]);
  isOnline = true;
  assert.deepEqual(await files.read(APP), { ok: true, data: { hello: 'old' } });
});

test('strings from before an update are not remembered for the next window', async (context) => {
  const host = createHost(NEW_MANIFEST);
  const files = createFiles(context, host.source);
  assert.deepEqual(await files.read(APP), { ok: true, data: { hello: 'old' } });
  host.sent = 'new';
  assert.deepEqual(await files.read(APP), { ok: true, data: { hello: 'new' } });
  await files.read(APP);
  assert.equal(host.requested.length, 2);
});

test('strings that cannot be kept are still used', async (context) => {
  context.mock.method(console, 'warn', () => {});

  const refuse = () => {
    throw new Error('No space left');
  };

  const files = new LocaleFiles({ ...createStorage({}), setItem: refuse }, { getBaseUrl: () => 'https://docs.example', ...createHost(NEW_MANIFEST).source });
  assert.deepEqual(await files.read({ ...APP, namespace: 'rpc' }), { ok: true, data: { hello: 'old' } });
});

// The test server has strings of its own. Changing the server does not start the App again.
function createTwoHosts() {
  const hosts = { production: createHost({ ok: true, data: { version: 'p1' } }), test: createHost({ ok: true, data: { version: 't1' } }) };
  hosts.production.sent = 'production';
  hosts.test.sent = 'test';
  let current = 'production';

  return {
    ...hosts,
    change: (name) => void (current = name),
    source: { getBaseUrl: () => `https://${current}.example`, getManifest: () => hosts[current].source.getManifest(), getLocale: (request) => hosts[current].source.getLocale(request) },
  };
}

test('after the server was changed the same file comes from the new one, and the strings of the old one are gone', async (context) => {
  const hosts = createTwoHosts();
  const files = createFiles(context, hosts.source);
  await files.read({ ...APP, namespace: 'rpc' });
  assert.deepEqual(await files.read(APP), { ok: true, data: { hello: 'production' } });
  hosts.change('test');
  assert.deepEqual(await Promise.all([files.read(APP), files.read(APP)]), Array(2).fill({ ok: true, data: { hello: 'test' } }));
  assert.deepEqual(Object.fromEntries(files.kept), { 'i18n-version': 't1', 'i18n-cache:zh-TW:app': '{"hello":"test"}' });
  assert.deepEqual([hosts.production.manifestReads, hosts.test.manifestReads], [1, 1]);
  hosts.change('production');
  assert.deepEqual(await files.read(APP), { ok: true, data: { hello: 'production' } });
  assert.equal(files.kept.get('i18n-version'), 'p1');
});

for (const late of ['getManifest', 'getLocale']) {
  test(`what the old server sends after the change is not kept for the new one: ${late}`, async (context) => {
    const hosts = createTwoHosts();
    let send;
    const isSent = new Promise((resolve) => (send = resolve));
    const { [late]: answer } = hosts.production.source;

    hosts.production.source[late] = async (request) => {
      await isSent;
      return await answer(request);
    };

    const files = createFiles(context, hosts.source);
    const asked = files.read(APP);
    await new Promise((resolve) => setImmediate(resolve));
    hosts.change('test');
    assert.deepEqual(await files.read(APP), { ok: true, data: { hello: 'test' } });
    send();
    assert.equal((await asked).ok, true);
    const kept = { 'i18n-version': 't1', 'i18n-cache:zh-TW:app': '{"hello":"test"}' };
    assert.deepEqual(Object.fromEntries(files.kept), kept);
    assert.deepEqual(await files.read(APP), { ok: true, data: { hello: 'test' } });
    assert.equal(hosts.test.requested.length, 1);
  });
}

test('a file that arrives right after the change, before any window asked again, is not kept either', async (context) => {
  const hosts = createTwoHosts();
  const files = createFiles(context, hosts.source);
  await files.read({ ...APP, namespace: 'rpc' });
  const asked = files.read(APP);
  hosts.change('test');
  await asked;
  assert.equal(files.kept.has('i18n-cache:zh-TW:app'), false);
});

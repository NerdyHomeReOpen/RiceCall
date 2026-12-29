import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { json, html, settle, stubFetch } from './api-stubs.mjs';

process.env.DOCS_BASE_URL = 'https://docs.example/';

const { setToken } = await import('@/api');
const { getManifest, getLocale, getCountries, getStaffList } = await import('@/api/static-json');
const { Env } = await import('@/utils/env');
const SERVICE_UNAVAILABLE = 'message:service-unavailable';

test('each file is read from its path without a token', async (t) => {
  setToken('t1');
  const calls = stubFetch(t, [() => json(200, { version: '1' }), () => json(200, { a: 'b' }), () => json(200, ['TW']), () => json(200, [{ id: 's1' }])]);
  assert.deepEqual(await getManifest(), { ok: true, data: { version: '1' } });
  assert.deepEqual(await getLocale({ locale: 'en-US', namespace: 'app' }), { ok: true, data: { strings: { a: 'b' }, isMismatched: false } });
  assert.deepEqual(await getCountries(), { ok: true, data: ['TW'] });
  assert.deepEqual(await getStaffList(), { ok: true, data: [{ id: 's1' }] });

  assert.deepEqual(
    calls.map((call) => call.url),
    ['https://docs.example/manifest.json', 'https://docs.example/locales/en-US/app.json', 'https://docs.example/country.json', 'https://docs.example/staff.json'],
  );

  assert.equal(
    calls.some((call) => call.headers.has('Authorization')),
    false,
  );
});

test('the manifest is tried once', async (t) => {
  const calls = stubFetch(t, [new TypeError('fetch failed')]);
  const result = await settle(t, getManifest());
  assert.equal(result.ok, false);
  assert.equal(calls.length, 1);
});

test('strings are tried once', async (t) => {
  const calls = stubFetch(t, [new TypeError('fetch failed')]);
  const result = await settle(t, getLocale({ locale: 'en-US', namespace: 'app' }));
  assert.deepEqual(result, { ok: false, error: { status: 0, message: SERVICE_UNAVAILABLE } });
  assert.equal(calls.length, 1);
});

// The checksum is that of the file as it is written, with its line breaks and its characters beyond ASCII.
const FILE = '{\n  "hello": "你好"\n}\n';

const SHA256 = createHash('sha256').update(FILE).digest('hex');
const request = { locale: 'zh-TW', namespace: 'app', sha256: SHA256 };

test('strings are compared with the checksum of their file', async (t) => {
  const calls = stubFetch(t, [() => new Response(FILE), () => new Response(FILE.replace('你好', '您好')), () => new Response(FILE)]);
  assert.deepEqual(await getLocale(request), { ok: true, data: { strings: { hello: '你好' }, isMismatched: false } });
  assert.deepEqual(await getLocale(request), { ok: true, data: { strings: { hello: '您好' }, isMismatched: true } });
  assert.deepEqual(await getLocale({ ...request, sha256: undefined }), { ok: true, data: { strings: { hello: '你好' }, isMismatched: false } });
  assert.equal(calls.length, 3);
});

test('strings do not come from what the browser kept', async (t) => {
  const calls = stubFetch(t, [() => new Response(FILE)]);
  await getLocale(request);
  assert.equal(calls[0].cache, 'no-cache');
});

test('without a way to calculate checksums, as on a plain http page, strings count as current', async (t) => {
  t.mock.getter(globalThis, 'crypto', () => ({}));
  stubFetch(t, [() => new Response(FILE.replace('你好', '您好'))]);
  assert.deepEqual(await getLocale(request), { ok: true, data: { strings: { hello: '您好' }, isMismatched: false } });
});

test('lists are retried like any read', async (t) => {
  const calls = stubFetch(t, [new TypeError('fetch failed'), new TypeError('fetch failed'), () => json(200, ['TW'])]);
  const result = await settle(t, getCountries());
  assert.deepEqual(result, { ok: true, data: ['TW'] });
  assert.equal(calls.length, 3);
});

test('an HTML page or a wrong shape is a failure', async (t) => {
  const failure = { ok: false, error: { status: 200, message: SERVICE_UNAVAILABLE } };
  stubFetch(t, [() => html(200), () => json(200, []), () => json(200, {}), () => json(200, {})]);
  assert.deepEqual(await getLocale({ locale: 'en-US', namespace: 'app' }), failure);
  assert.deepEqual(await getLocale({ locale: 'en-US', namespace: 'app' }), failure);
  assert.deepEqual(await getCountries(), failure);
  assert.deepEqual(await getStaffList(), failure);
});

test('an unset base url fails without sending', async (t) => {
  t.mock.method(Env, 'get', () => ({ DOCS_BASE_URL: '' }));
  const calls = stubFetch(t, [() => json(200, {})]);
  const expected = { ok: false, error: { status: 0, message: SERVICE_UNAVAILABLE } };
  assert.deepEqual(await getManifest(), expected);
  assert.deepEqual(await settle(t, getLocale({ locale: 'en-US', namespace: 'app' })), expected);
  assert.equal(calls.length, 0);
});

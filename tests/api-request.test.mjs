import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

import { json, html, settle, stubFetch } from './api-stubs.mjs';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const { setToken } = await import('@/api');
const { sendRequest, withRetry } = await import('@/api/request');
const { postErrorReport } = await import('@/api/error-report');
const { Env } = await import('@/utils/env');
const SERVICE_UNAVAILABLE = 'message:service-unavailable';
const read = (overrides) => sendRequest({ method: 'GET', url: 'https://x.example/a', label: 'a', toData: (body) => (body ? { data: body } : null), ...overrides });
const withWebhook = (t, url) => t.mock.method(Env, 'get', () => ({ ERROR_SUBMISSION_URL: url }));

test('a refused request resolves with its status, key and data', async (t) => {
  stubFetch(t, [() => json(429, { message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } })]);
  assert.deepEqual(await read(), { ok: false, error: { status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } } });
});

test('a usable answer resolves with its data and message', async (t) => {
  stubFetch(t, [() => json(200, { message: 'success', data: 1 })]);
  assert.deepEqual(await read({ toData: (body) => ({ data: body.data, message: body.message }) }), { ok: true, data: 1, message: 'success' });
});

test('an answer that toData cannot use is a failure', async (t) => {
  stubFetch(t, [() => json(200, { unexpected: true })]);
  assert.deepEqual(await read({ toData: () => null }), { ok: false, error: { status: 200, message: SERVICE_UNAVAILABLE } });
});

test('a lost connection resolves with status 0', async (t) => {
  stubFetch(t, [new TypeError('fetch failed')]);
  assert.deepEqual(await read(), { ok: false, error: { status: 0, message: SERVICE_UNAVAILABLE } });
});

test('a rejection that is not a connection failure still resolves with status 0', async (t) => {
  stubFetch(t, [new RangeError('invalid url')]);
  assert.deepEqual(await read(), { ok: false, error: { status: 0, message: SERVICE_UNAVAILABLE } });
});

test('a timeout resolves with request-timeout', async (t) => {
  stubFetch(t, [new DOMException('The operation timed out.', 'TimeoutError')]);
  assert.deepEqual(await read(), { ok: false, error: { status: 0, message: 'message:request-timeout' } });
});

test('a 200 answer that is not JSON is a failure', async (t) => {
  stubFetch(t, [() => html(200)]);
  assert.deepEqual(await read(), { ok: false, error: { status: 200, message: SERVICE_UNAVAILABLE } });
});

test('a body that cannot be read is a failure', async (t) => {
  const broken = new Response(new ReadableStream({ pull: (controller) => controller.error(new TypeError('terminated')) }), { status: 200 });
  stubFetch(t, [() => broken]);
  assert.deepEqual(await read(), { ok: false, error: { status: 200, message: SERVICE_UNAVAILABLE } });
});

test('a read times out after 15 seconds and a write has no timeout', async (t) => {
  const calls = stubFetch(t, [() => json(200, { ok: 1 })]);
  await read();
  await read({ method: 'POST' });
  assert.ok(calls[0].signal instanceof AbortSignal);
  assert.equal(calls[1].signal, undefined);
  assert.equal(calls[1].method, 'POST');
});

test('a read can set its own timeout', async (t) => {
  const calls = stubFetch(t, [() => json(200, { ok: 1 })]);
  await read({ timeoutMs: 20 });
  assert.equal(calls[0].signal.aborted, false);
  await sleep(60);
  assert.equal(calls[0].signal.aborted, true);
});

test('withRetry sends a read 4 times and a write once when the connection is lost', async (t) => {
  const calls = stubFetch(t, [new TypeError('fetch failed')]);
  const expected = { ok: false, error: { status: 0, message: SERVICE_UNAVAILABLE } };

  assert.deepEqual(
    await settle(
      t,
      withRetry('GET', () => read()),
    ),
    expected,
  );

  assert.equal(calls.length, 4);
  calls.length = 0;

  assert.deepEqual(
    await settle(
      t,
      withRetry('POST', () => read({ method: 'POST' })),
    ),
    expected,
  );

  assert.equal(calls.length, 1);
});

test('withRetry returns the later answer once a retry succeeds', async (t) => {
  const calls = stubFetch(t, [() => json(503, { message: SERVICE_UNAVAILABLE }), () => json(200, { message: 'success' })]);

  const result = await settle(
    t,
    withRetry('GET', () => read()),
  );

  assert.equal(result.ok, true);
  assert.equal(calls.length, 2);
});

test('an error report succeeds on an empty 204, once, without a token', async (t) => {
  setToken('t1');
  withWebhook(t, 'https://hook.example/secret');
  const calls = stubFetch(t, [() => new Response(null, { status: 204 })]);
  const result = await postErrorReport({ content: 'x' });
  assert.deepEqual(result, { ok: true, data: null });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://hook.example/secret');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].headers.get('Content-Type'), 'application/json');
  assert.equal(calls[0].headers.has('Authorization'), false);
});

test('an error report is not resent after a failure', async (t) => {
  withWebhook(t, 'https://hook.example/secret');
  const calls = stubFetch(t, [() => json(503, { message: SERVICE_UNAVAILABLE })]);
  const result = await settle(t, postErrorReport({ content: 'x' }));
  assert.equal(result.ok, false);
  assert.equal(calls.length, 1);
});

test('an error report never logs the webhook url', async (t) => {
  withWebhook(t, 'https://hook.example/secret');
  stubFetch(t, [() => json(500, { message: 'message:server-error' })]);
  const logged = [];
  t.mock.method(console, 'error', (...lines) => logged.push(lines.join(' ')));
  t.mock.method(console, 'info', (...lines) => logged.push(lines.join(' ')));
  const result = await postErrorReport({ content: 'x' });
  assert.deepEqual(result, { ok: false, error: { status: 500, message: 'message:server-error' } });
  assert.ok(logged.length > 0);

  assert.equal(
    logged.some((line) => line.includes('secret')),
    false,
  );
});

test('an error report without a configured url sends nothing', async (t) => {
  withWebhook(t, null);
  const calls = stubFetch(t, [() => new Response(null, { status: 204 })]);
  const result = await postErrorReport({ content: 'x' });
  assert.equal(calls.length, 0);
  assert.equal(result.ok, false);
});

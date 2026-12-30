import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

import { json, html, settle, stubFetch } from './api-stubs.mjs';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const { sendRequest, withRetry } = await import('@/api/request');
const SERVICE_UNAVAILABLE = 'message:service-unavailable';
const read = (overrides) => sendRequest({ method: 'GET', url: 'https://x.example/a', label: 'a', toData: (body) => (body ? { data: body } : null), ...overrides });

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

test('an answer that stops halfway until the time is over is a timeout, not a broken service', async (t) => {
  // As with fetch: the time that is over ends the body as well.
  t.mock.method(globalThis, 'fetch', async (_, { signal }) => {
    const start = (controller) => {
      controller.enqueue(new TextEncoder().encode('{"data":['));
      signal.addEventListener('abort', () => controller.error(signal.reason));
    };

    return new Response(new ReadableStream({ start }), { status: 200 });
  });

  assert.deepEqual(await read({ timeoutMs: 20 }), { ok: false, error: { status: 0, message: 'message:request-timeout' } });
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

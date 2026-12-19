import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const api = await import('@/api');
const json = (status, message, data) => new Response(JSON.stringify({ success: status < 400, code: status, message, data }), { status });
const html = (status) => new Response('<html>Bad gateway</html>', { status, headers: { 'Content-Type': 'text/html' } });

// Retries wait with backoff; fake timers let each test step through the waits instantly.
function stubFetch(t, responses) {
  const calls = [];
  t.mock.timers.enable({ apis: ['setTimeout'] });

  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ path: new URL(url).pathname, method: init?.method ?? 'GET' });
    const next = responses[Math.min(calls.length, responses.length) - 1];
    if (next instanceof Error) throw next;
    return next();
  });

  return calls;
}

async function settle(t, promise) {
  let isDone = false;

  promise.then(
    () => (isDone = true),
    () => (isDone = true),
  );

  while (!isDone) {
    await new Promise((resolve) => setImmediate(resolve));
    t.mock.timers.tick(10_000);
  }

  return promise;
}

test('a wrong password is sent once', async (t) => {
  const calls = stubFetch(t, [() => json(401, 'message:invalid-account-or-password')]);
  await assert.rejects(settle(t, api.post('/account/login', {})), /invalid-account-or-password/);
  assert.equal(calls.length, 1);
});

test('rate limiting is not retried', async (t) => {
  const calls = stubFetch(t, [() => json(429, 'message:too-many-failed-attempts')]);
  await assert.rejects(settle(t, api.get('/user', { userId: 'u1' })), (e) => e instanceof api.ApiError && e.status === 429);
  assert.equal(calls.length, 1);
});

test('a server error is not retried', async (t) => {
  const calls = stubFetch(t, [() => json(500, 'message:server-error')]);
  await assert.rejects(settle(t, api.get('/user', { userId: 'u1' })));
  assert.equal(calls.length, 1);
});

test('a GET is retried after an unavailable service and returns the later response', async (t) => {
  const calls = stubFetch(t, [() => json(503, 'Service unavailable'), () => json(200, 'success', { userId: 'u1' })]);
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), { data: { userId: 'u1' }, message: 'success' });
  assert.equal(calls.length, 2);
});

test('a gateway error page keeps its status and is retried three times', async (t) => {
  const calls = stubFetch(t, [() => html(502)]);
  await assert.rejects(settle(t, api.get('/user', { userId: 'u1' })), (e) => e instanceof api.ApiError && e.status === 502);
  assert.equal(calls.length, 4);
});

test('a GET is retried when the network fails', async (t) => {
  const calls = stubFetch(t, [new TypeError('fetch failed'), () => json(200, 'success', { userId: 'u1' })]);
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), { data: { userId: 'u1' }, message: 'success' });
  assert.equal(calls.length, 2);
});

test('a POST is not resent after a network failure', async (t) => {
  const calls = stubFetch(t, [new TypeError('fetch failed')]);
  await assert.rejects(settle(t, api.post('/server/create', {})), TypeError);
  assert.equal(calls.length, 1);
});

test('a POST is resent after an unavailable service but not after a gateway timeout', async (t) => {
  const unavailable = stubFetch(t, [() => json(503, 'Service unavailable'), () => json(200, 'success', {})]);
  await settle(t, api.post('/server/create', {}));
  assert.equal(unavailable.length, 2);
  t.mock.reset();
  const timedOut = stubFetch(t, [() => html(504)]);
  await assert.rejects(settle(t, api.post('/server/create', {})), (e) => e instanceof api.ApiError && e.status === 504);
  assert.equal(timedOut.length, 1);
});

test('retries wait before sending again', async (t) => {
  const calls = stubFetch(t, [() => json(503, 'Service unavailable'), () => json(200, 'success', {})]);
  const request = api.get('/user', { userId: 'u1' });
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.length, 1);
  await settle(t, request);
  assert.equal(calls.length, 2);
});

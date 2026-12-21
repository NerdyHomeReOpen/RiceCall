import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const api = await import('@/api');
const { ApiError } = await import('@/shared/api-error');
const json = (status, message, data) => new Response(JSON.stringify({ message, data }), { status });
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

const failureOf = (expected) => (e) => {
  assert.ok(e instanceof ApiError, `expected ApiError, got ${e}`);
  assert.deepEqual(e.failure, expected);
  return true;
};

test('a gateway HTML page becomes service-unavailable with its status kept', async (t) => {
  stubFetch(t, [() => html(502)]);
  await assert.rejects(settle(t, api.post('/server/create', {})), failureOf({ status: 502, message: 'message:service-unavailable' }));
});

test('a failure body keeps its key and data', async (t) => {
  stubFetch(t, [() => json(429, 'message:too-many-requests', { retryAfterSeconds: 5 })]);
  await assert.rejects(settle(t, api.get('/user', { userId: 'u1' })), failureOf({ status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } }));
});

test('a wrong password is sent once', async (t) => {
  const calls = stubFetch(t, [() => json(401, 'message:invalid-account-or-password')]);
  await assert.rejects(settle(t, api.post('/account/login', {})), failureOf({ status: 401, message: 'message:invalid-account-or-password' }));
  assert.equal(calls.length, 1);
});

test('rate limiting is not retried', async (t) => {
  const calls = stubFetch(t, [() => json(429, 'message:too-many-failed-attempts')]);
  await assert.rejects(settle(t, api.get('/user', { userId: 'u1' })), failureOf({ status: 429, message: 'message:too-many-failed-attempts' }));
  assert.equal(calls.length, 1);
});

test('a server error is not retried', async (t) => {
  const calls = stubFetch(t, [() => json(500, 'message:server-error')]);
  await assert.rejects(settle(t, api.get('/user', { userId: 'u1' })));
  assert.equal(calls.length, 1);
});

test('a GET that keeps getting 503 is retried three times and then thrown', async (t) => {
  const calls = stubFetch(t, [() => json(503, 'message:service-unavailable')]);
  await assert.rejects(settle(t, api.get('/user', { userId: 'u1' })), failureOf({ status: 503, message: 'message:service-unavailable' }));
  assert.equal(calls.length, 4);
});

test('a GET is retried after an unavailable service and returns the later response', async (t) => {
  const calls = stubFetch(t, [() => json(503, 'message:service-unavailable'), () => json(200, 'success', { userId: 'u1' })]);
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), { data: { userId: 'u1' }, message: 'success' });
  assert.equal(calls.length, 2);
});

test('a GET is retried when the network fails', async (t) => {
  const calls = stubFetch(t, [new TypeError('fetch failed'), () => json(200, 'success', { userId: 'u1' })]);
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), { data: { userId: 'u1' }, message: 'success' });
  assert.equal(calls.length, 2);
});

test('a GET that times out fails as request-timeout with status 0', async (t) => {
  stubFetch(t, [new DOMException('The operation timed out.', 'TimeoutError')]);
  await assert.rejects(settle(t, api.get('/user', { userId: 'u1' })), failureOf({ status: 0, message: 'message:request-timeout' }));
});

test('a POST is not resent after a network failure and fails with status 0', async (t) => {
  const calls = stubFetch(t, [new TypeError('fetch failed')]);
  await assert.rejects(settle(t, api.post('/server/create', {})), failureOf({ status: 0, message: 'message:service-unavailable' }));
  assert.equal(calls.length, 1);
});

test('a POST is resent after an unavailable service but not after a gateway timeout', async (t) => {
  const unavailable = stubFetch(t, [() => json(503, 'message:service-unavailable'), () => json(200, 'success', {})]);
  await settle(t, api.post('/server/create', {}));
  assert.equal(unavailable.length, 2);
  t.mock.reset();
  const timedOut = stubFetch(t, [() => html(504)]);
  await assert.rejects(settle(t, api.post('/server/create', {})), failureOf({ status: 504, message: 'message:service-unavailable' }));
  assert.equal(timedOut.length, 1);
});

test('retries wait before sending again', async (t) => {
  const calls = stubFetch(t, [() => json(503, 'message:service-unavailable'), () => json(200, 'success', {})]);
  const request = api.get('/user', { userId: 'u1' });
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.length, 1);
  await settle(t, request);
  assert.equal(calls.length, 2);
});

test('login-required is recognised only by its key', () => {
  assert.equal(api.isLoginRequired(new ApiError({ status: 401, message: 'message:login-required' })), true);
  assert.equal(api.isLoginRequired(new ApiError({ status: 401, message: 'message:invalid-account-or-password' })), false);
  assert.equal(api.isLoginRequired(new ApiError({ status: 403, message: 'message:account-suspended' })), false);
  assert.equal(api.isLoginRequired(new Error('message:login-required')), false);
  assert.equal(api.isLoginRequired(new TypeError('fetch failed')), false);
});

function stubMainService(t, acceptedToken) {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const token = new Headers(init?.headers).get('Authorization')?.replace('Bearer ', '');
    calls.push({ path: new URL(url).pathname, token });
    return token === acceptedToken.value ? json(200, 'success', { userId: 'u1' }) : json(401, 'message:login-required');
  });

  return calls;
}

test('login-required renews the token once and sends the request again with the new token', async (t) => {
  const calls = stubMainService(t, { value: 'new-token' });
  let renewals = 0;
  api.setToken('old-token');

  api.setTokenRenewer(async () => {
    renewals++;
    api.setToken('new-token');
    return true;
  });

  assert.deepEqual(await api.get('/user', { userId: 'u1' }), { data: { userId: 'u1' }, message: 'success' });
  assert.equal(renewals, 1);

  assert.deepEqual(
    calls.map((c) => c.token),
    ['old-token', 'new-token'],
  );
});

test('when the token cannot be renewed the request fails without being sent again', async (t) => {
  const calls = stubMainService(t, { value: 'never' });
  let renewals = 0;
  api.setToken('old-token');

  api.setTokenRenewer(async () => {
    renewals++;
    return false;
  });

  await assert.rejects(api.get('/user', { userId: 'u1' }), (e) => api.isLoginRequired(e));
  assert.equal(renewals, 1);
  assert.equal(calls.length, 1);
});

test('a renewal refused for the version fails the request with version-too-low instead of login-required', async (t) => {
  const calls = stubMainService(t, { value: 'never' });
  const failure = { status: 400, message: 'message:version-too-low' };
  api.setToken('old-token');

  api.setTokenRenewer(async () => {
    throw new ApiError(failure);
  });

  await assert.rejects(api.get('/user', { userId: 'u1' }), failureOf(failure));
  assert.equal(calls.length, 1);
});

test('two requests rejected with login-required at the same time share one renewal', async (t) => {
  stubMainService(t, { value: 'new-token' });
  let renewals = 0;
  api.setToken('old-token');

  api.setTokenRenewer(async () => {
    renewals++;
    await new Promise((r) => setTimeout(r, 20));
    api.setToken('new-token');
    return true;
  });

  await Promise.all([api.get('/user', { userId: 'u1' }), api.post('/user/edit', {})]);
  assert.equal(renewals, 1);
});

test('the token check itself never triggers a renewal', async (t) => {
  stubMainService(t, { value: 'never' });
  let renewals = 0;
  api.setToken('old-token');
  api.setTokenRenewer(async () => (renewals++, false));
  await assert.rejects(api.post('/token/verify', { token: 'old-token' }), (e) => api.isLoginRequired(e));
  assert.equal(renewals, 0);
});

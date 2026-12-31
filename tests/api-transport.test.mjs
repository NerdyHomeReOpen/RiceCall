import assert from 'node:assert/strict';
import { test } from 'node:test';

import { html, json as jsonBody, settle, stubFetch } from './api-stubs.mjs';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const api = await import('@/api');
const { onApiFailure } = await import('@/api/failure-events');
const { renewSession } = await import('@/main/auth/renewal');
const { autoLogin } = await import('@/main/auth/requests');
const json = (status, message, data) => jsonBody(status, { message, data });
const failed = (status, message, data) => ({ ok: false, error: data === undefined ? { status, message } : { status, message, data } });

// Every failure announced while the test runs.
function collectEvents(t) {
  const events = [];
  t.after(onApiFailure((failure) => events.push(failure)));
  return events;
}

test('a gateway HTML page becomes service-unavailable with its status kept', async (t) => {
  stubFetch(t, [() => html(502)]);
  assert.deepEqual(await settle(t, api.post('/server/create', {})), failed(502, 'message:service-unavailable'));
});

test('a failure body keeps its key and data', async (t) => {
  stubFetch(t, [() => json(429, 'message:too-many-requests', { retryAfterSeconds: 5 })]);
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), failed(429, 'message:too-many-requests', { retryAfterSeconds: 5 }));
});

test('a wrong password is sent once and renews nothing', async (t) => {
  const calls = stubFetch(t, [() => json(401, 'message:invalid-account-or-password')]);
  let renewals = 0;
  api.setTokenRenewer(async () => (renewals++, { ok: true, data: null }));
  assert.deepEqual(await settle(t, api.post('/account/login', {})), failed(401, 'message:invalid-account-or-password'));
  assert.equal(calls.length, 1);
  assert.equal(renewals, 0);
});

test('rate limiting is not retried', async (t) => {
  const calls = stubFetch(t, [() => json(429, 'message:too-many-failed-attempts')]);
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), failed(429, 'message:too-many-failed-attempts'));
  assert.equal(calls.length, 1);
});

test('a server error is not retried', async (t) => {
  const calls = stubFetch(t, [() => json(500, 'message:server-error')]);
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), failed(500, 'message:server-error'));
  assert.equal(calls.length, 1);
});

test('a GET that keeps getting 503 is retried three times and then fails', async (t) => {
  const calls = stubFetch(t, [() => json(503, 'message:service-unavailable')]);
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), failed(503, 'message:service-unavailable'));
  assert.equal(calls.length, 4);
});

test('a GET is retried after an unavailable service and returns the later response', async (t) => {
  const calls = stubFetch(t, [() => json(503, 'message:service-unavailable'), () => json(200, 'success', { userId: 'u1' })]);
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), { ok: true, data: { userId: 'u1' }, message: 'success' });
  assert.equal(calls.length, 2);
});

test('a GET is retried when the network fails', async (t) => {
  const calls = stubFetch(t, [new TypeError('fetch failed'), () => json(200, 'success', { userId: 'u1' })]);
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), { ok: true, data: { userId: 'u1' }, message: 'success' });
  assert.equal(calls.length, 2);
});

test('a GET that times out fails as request-timeout with status 0', async (t) => {
  const calls = stubFetch(t, [new DOMException('The operation timed out.', 'TimeoutError')]);
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), failed(0, 'message:request-timeout'));
  assert.equal(calls.length, 4);
});

for (const [name, read] of Object.entries({ fetchServerMembers: { serverId: 's1' }, fetchChannelMembers: { serverId: 's1', channelId: 'c1' } })) {
  test(`${name}: a list of members that takes too long is not asked for again, after any other failure it is`, async (t) => {
    const requests = await import('@/main/api/requests');
    const slow = stubFetch(t, [new DOMException('The operation timed out.', 'TimeoutError')]);
    assert.deepEqual(await settle(t, requests[name](read)), failed(0, 'message:request-timeout'));
    assert.equal(slow.length, 1);
    t.mock.restoreAll();

    for (const [answer, attempts] of [
      [new TypeError('fetch failed'), 4],
      [() => json(503, 'message:service-unavailable'), 4],
      [() => json(500, 'message:internal-server-error'), 1],
      [() => json(429, 'message:too-many-requests'), 1],
    ]) {
      t.mock.timers.reset();
      const calls = stubFetch(t, [answer]);
      assert.equal((await settle(t, requests[name](read))).ok, false);
      assert.equal(calls.length, attempts);
      t.mock.restoreAll();
    }
  });
}

test('a POST is not resent after a network failure and fails with status 0', async (t) => {
  const calls = stubFetch(t, [new TypeError('fetch failed')]);
  assert.deepEqual(await settle(t, api.post('/server/create', {})), failed(0, 'message:service-unavailable'));
  assert.equal(calls.length, 1);
});

test('a POST is resent after an unavailable service but not after a gateway timeout', async (t) => {
  const unavailable = stubFetch(t, [() => json(503, 'message:service-unavailable'), () => json(200, 'success', {})]);
  await settle(t, api.post('/server/create', {}));
  assert.equal(unavailable.length, 2);
  t.mock.reset();
  const timedOut = stubFetch(t, [() => html(504)]);
  assert.deepEqual(await settle(t, api.post('/server/create', {})), failed(504, 'message:service-unavailable'));
  assert.equal(timedOut.length, 1);
});

test('a read does not wait for another one of the same address, which browsers do for the sake of their cache', async (t) => {
  const calls = stubFetch(t, [() => json(200, 'success', null)]);
  await settle(t, api.get('/user', { userId: 'u1' }));
  assert.equal(calls[0].cache, 'no-store');
});

test('retries wait before sending again', async (t) => {
  const calls = stubFetch(t, [() => json(503, 'message:service-unavailable'), () => json(200, 'success', {})]);
  const request = api.get('/user', { userId: 'u1' });
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.length, 1);
  await settle(t, request);
  assert.equal(calls.length, 2);
});

// Main Service that accepts one token on every path, so only a renewal can turn a rejection into an answer.
function stubMainService(t, acceptedToken) {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const token = new Headers(init?.headers).get('Authorization')?.replace('Bearer ', '');
    calls.push({ path: new URL(url).pathname, token });
    return token === acceptedToken ? json(200, 'success', { userId: 'u1' }) : json(401, 'message:login-required');
  });

  return calls;
}

// Every request is rejected with login-required, and the token check answers as given, through the renewal the App really uses.
function stubRejectedSession(t, answerTokenCheck) {
  const paths = [];
  t.mock.timers.enable({ apis: ['setTimeout'] });

  t.mock.method(globalThis, 'fetch', async (url) => {
    const { pathname } = new URL(url);
    paths.push(pathname);
    return pathname === '/token/verify' ? answerTokenCheck() : json(401, 'message:login-required');
  });

  api.setToken('old-token');
  api.setTokenRenewer(() => renewSession(api.getToken(), { verify: autoLogin, getStoredToken: api.getToken, saveToken: api.setToken }));
  return { countOf: (path) => paths.filter((sent) => sent === path).length };
}

test('login-required renews the token once and sends the request again with the new token', async (t) => {
  const events = collectEvents(t);
  const calls = stubMainService(t, 'new-token');
  let renewals = 0;
  api.setToken('old-token');

  api.setTokenRenewer(async () => {
    renewals++;
    api.setToken('new-token');
    return { ok: true, data: null };
  });

  assert.deepEqual(await api.get('/user', { userId: 'u1' }), { ok: true, data: { userId: 'u1' }, message: 'success' });
  assert.equal(renewals, 1);
  assert.deepEqual(events, []);

  assert.deepEqual(
    calls.map((c) => c.token),
    ['old-token', 'new-token'],
  );
});

test('a request rejected again after a renewal is not renewed a second time', async (t) => {
  const events = collectEvents(t);
  const calls = stubMainService(t, 'never');
  let renewals = 0;
  api.setToken('old-token');
  api.setTokenRenewer(async () => (renewals++, { ok: true, data: null }));
  assert.deepEqual(await api.get('/user', { userId: 'u1' }), failed(401, 'message:login-required'));
  assert.equal(renewals, 1);
  assert.equal(calls.length, 2);
  assert.equal(events.length, 1);
});

test('the request sent again after a renewal keeps the retry rules', async (t) => {
  const calls = stubFetch(t, [() => json(401, 'message:login-required'), () => json(503, 'message:service-unavailable'), () => json(200, 'success', { userId: 'u1' })]);
  api.setTokenRenewer(async () => ({ ok: true, data: null }));
  assert.equal((await settle(t, api.get('/user', { userId: 'u1' }))).ok, true);
  assert.equal(calls.length, 3);
});

test('a refused renewal fails the request with its own failure and sends nothing again', async (t) => {
  const events = collectEvents(t);
  const calls = stubMainService(t, 'never');
  const failure = { status: 400, message: 'message:version-too-low' };
  api.setToken('old-token');
  api.setTokenRenewer(async () => ({ ok: false, error: failure }));
  const result = await api.get('/user', { userId: 'u1' });
  assert.equal(result.error, failure);
  assert.equal(calls.length, 1);
  assert.deepEqual(events, [failure]);
});

test('a renewer that throws fails the request instead of rejecting', async (t) => {
  const events = collectEvents(t);
  stubMainService(t, 'never');
  api.setToken('old-token');

  api.setTokenRenewer(async () => {
    throw new Error('disk full');
  });

  assert.deepEqual(await api.get('/user', { userId: 'u1' }), failed(0, 'message:service-unavailable'));
  assert.deepEqual(events, [{ status: 0, message: 'message:service-unavailable' }]);
});

test('two requests rejected with login-required at the same time share one renewal', async (t) => {
  stubMainService(t, 'new-token');
  let renewals = 0;
  api.setToken('old-token');

  api.setTokenRenewer(async () => {
    renewals++;
    await new Promise((r) => setTimeout(r, 20));
    api.setToken('new-token');
    return { ok: true, data: null };
  });

  await Promise.all([api.get('/user', { userId: 'u1' }), api.post('/user/edit', {})]);
  assert.equal(renewals, 1);
});

test('a connection lost while renewing reports the lost connection', async (t) => {
  const events = collectEvents(t);

  const { countOf } = stubRejectedSession(t, () => {
    throw new TypeError('fetch failed');
  });

  const result = await settle(t, api.get('/user', { userId: 'u1' }));
  assert.deepEqual(result, failed(0, 'message:service-unavailable'));
  assert.equal(countOf('/token/verify'), 1);
  assert.deepEqual(events, [result.error]);
  assert.equal(api.getToken(), 'old-token');
});

test('a renewal answered with 503 is not multiplied by the waiting request', async (t) => {
  const { countOf } = stubRejectedSession(t, () => json(503, 'message:service-unavailable'));
  assert.deepEqual(await settle(t, api.get('/user', { userId: 'u1' })), failed(503, 'message:service-unavailable'));
  assert.equal(countOf('/token/verify'), 4);
  assert.equal(countOf('/user'), 1);
});

test('requests waiting on one refused renewal announce one failure', async (t) => {
  const events = collectEvents(t);
  const { countOf } = stubRejectedSession(t, () => json(401, 'message:login-required'));
  const reads = ['u1', 'u2', 'u3'].map((userId) => api.get('/user', { userId }));
  const results = await settle(t, Promise.all(reads));
  for (const result of results) assert.deepEqual(result, failed(401, 'message:login-required'));
  assert.equal(countOf('/token/verify'), 1);
  assert.equal(events.length, 1);
});

test('a read that succeeds on the third attempt announces nothing', async (t) => {
  const events = collectEvents(t);
  const calls = stubFetch(t, [() => html(502), () => html(502), () => json(200, 'success', { userId: 'u1' })]);
  assert.equal((await settle(t, api.get('/user', { userId: 'u1' }))).ok, true);
  assert.equal(calls.length, 3);
  assert.deepEqual(events, []);
});

test('a session check neither renews nor announces', async (t) => {
  const events = collectEvents(t);
  const { countOf } = stubRejectedSession(t, () => json(401, 'message:login-required'));
  assert.deepEqual(await settle(t, api.post('/token/verify', { token: 'old-token' }, { isSessionCheck: true })), failed(401, 'message:login-required'));
  assert.equal(countOf('/token/verify'), 1);
  assert.deepEqual(events, []);
});

test('a listener that never settles does not delay the result', async (t) => {
  t.after(onApiFailure(() => new Promise(() => {})));
  stubFetch(t, [() => json(500, 'message:server-error')]);
  assert.deepEqual(await api.get('/user', { userId: 'u1' }), failed(500, 'message:server-error'));
});

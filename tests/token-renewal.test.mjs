import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const api = await import('@/api');
const ok = (data) => new Response(JSON.stringify({ success: true, code: 200, message: 'success', data }), { status: 200 });
const rejected = () => new Response(JSON.stringify({ success: false, code: 401, message: 'message:invalid-token' }), { status: 401 });

function stubMainService(t, acceptedToken) {
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const token = new Headers(init?.headers).get('Authorization')?.replace('Bearer ', '');
    calls.push({ path: new URL(url).pathname, token });
    return token === acceptedToken.value ? ok({ userId: 'u1' }) : rejected();
  });

  return calls;
}

test('a rejected token is renewed once and the request is sent again with the new token', async (t) => {
  const accepted = { value: 'new-token' };
  const calls = stubMainService(t, accepted);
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

test('when the token cannot be renewed the request fails without retrying', async (t) => {
  const calls = stubMainService(t, { value: 'never' });
  let renewals = 0;
  api.setToken('old-token');

  api.setTokenRenewer(async () => {
    renewals++;
    return false;
  });

  await assert.rejects(api.get('/user', { userId: 'u1' }), (e) => api.isInvalidTokenError(e));
  assert.equal(renewals, 1);
  assert.equal(calls.length, 1);
});

test('requests rejected at the same time share one renewal', async (t) => {
  stubMainService(t, { value: 'new-token' });
  let renewals = 0;
  api.setToken('old-token');

  api.setTokenRenewer(async () => {
    renewals++;
    await new Promise((r) => setTimeout(r, 20));
    api.setToken('new-token');
    return true;
  });

  await Promise.all([api.get('/user', { userId: 'u1' }), api.get('/friends', { userId: 'u1' }), api.post('/user/edit', {})]);
  assert.equal(renewals, 1);
});

test('the token check itself never triggers a renewal', async (t) => {
  stubMainService(t, { value: 'never' });
  let renewals = 0;
  api.setToken('old-token');
  api.setTokenRenewer(async () => (renewals++, false));
  await assert.rejects(api.post('/token/verify', { token: 'old-token' }), (e) => api.isInvalidTokenError(e));
  assert.equal(renewals, 0);
});

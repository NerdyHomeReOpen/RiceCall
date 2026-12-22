import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { json, settle, stubFetch } from './api-stubs.mjs';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const api = await import('@/api');
const { fetchMyUser } = await import('@/main/api/requests');
const { getTokenUserId } = await import('@/utils/token');
const toToken = (payload) => ['header', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'signature'].join('.');

afterEach(() => api.removeToken());

test('the user id is read from the token', () => {
  assert.equal(getTokenUserId(toToken({ userId: 'u1', tokenVersion: 0, isWebLogin: false })), 'u1');

  // These characters make the payload use the two letters that differ between base64 and base64url.
  assert.equal(getTokenUserId(toToken({ note: '???>>>~~~', userId: 'u1' })), 'u1');
});

test('a token without a readable user id gives null', () => {
  for (const token of ['', 'not-a-token', 'a.b.c', toToken({}), toToken({ userId: 1 }), toToken(null)]) assert.equal(getTokenUserId(token), null, token);
});

test('without a session nothing is requested', async (t) => {
  const calls = stubFetch(t, [() => json(200, { message: 'success', data: { userId: 'u1' } })]);
  assert.deepEqual(await settle(t, fetchMyUser()), { ok: true, data: null });
  assert.equal(calls.length, 0);
});

test('the user of the current token is requested, also after another account logs in', async (t) => {
  const calls = stubFetch(t, [() => json(200, { message: 'success', data: { userId: 'u1' } }), () => json(200, { message: 'success', data: { userId: 'u2' } })]);

  for (const userId of ['u1', 'u2']) {
    const token = toToken({ userId });
    api.setToken(token);
    assert.deepEqual((await settle(t, fetchMyUser())).data, { userId });
    assert.equal(new URL(calls.at(-1).url).search, `?userId=${userId}`);
    assert.equal(calls.at(-1).headers.get('Authorization'), `Bearer ${token}`);
  }
});

test('a user Main Service cannot find is a failure, so the screen does not wait for it', async (t) => {
  stubFetch(t, [() => json(200, { message: 'success', data: null })]);
  api.setToken(toToken({ userId: 'u1' }));
  assert.deepEqual(await settle(t, fetchMyUser()), { ok: false, error: { status: 404, message: 'message:data-not-found' } });
});

test('a token that names no user ends the session', async (t) => {
  const calls = stubFetch(t, [() => json(200, { message: 'success', data: null })]);
  api.setToken('not-a-token');
  assert.deepEqual(await settle(t, fetchMyUser()), { ok: false, error: { status: 401, message: 'message:login-required' } });
  assert.equal(calls.length, 0);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

const { renewSession } = await import('@/main/auth/renewal');

function fakeRenewal(result, storedToken = 'old-token') {
  const calls = { verified: [], saved: [] };

  const actions = {
    verify: async (token) => (calls.verified.push(token), result),
    getStoredToken: () => storedToken,
    saveToken: (token) => void calls.saved.push(token),
  };

  return { calls, actions };
}

test('without a token the session is over and nothing is verified', async () => {
  const { calls, actions } = fakeRenewal({ ok: true, data: { token: 'new-token' } });
  const result = await renewSession(null, actions);
  assert.deepEqual(result, { ok: false, error: { status: 401, message: 'message:login-required' } });
  assert.deepEqual(calls, { verified: [], saved: [] });
});

// One failure object is announced once, so a session that ends later needs an object of its own.
test('each ended session is a failure of its own', async () => {
  const { actions } = fakeRenewal({ ok: true, data: { token: 'new-token' } });
  const [first, second] = [await renewSession(null, actions), await renewSession(null, actions)];
  assert.notEqual(first.error, second.error);
});

test('a refused verification is returned as it is and saves nothing', async () => {
  const failure = { status: 403, message: 'message:account-suspended', data: { suspendedUntil: -1 } };
  const { calls, actions } = fakeRenewal({ ok: false, error: failure });
  const result = await renewSession('old-token', actions);
  assert.equal(result.ok, false);
  assert.equal(result.error, failure);
  assert.deepEqual(calls.saved, []);
});

test('a renewed token is saved', async () => {
  const { calls, actions } = fakeRenewal({ ok: true, data: { token: 'new-token' } });
  assert.deepEqual(await renewSession('old-token', actions), { ok: true, data: null });
  assert.deepEqual(calls, { verified: ['old-token'], saved: ['new-token'] });
});

for (const [name, result] of [
  ['a new token', { ok: true, data: { token: 'new-token' } }],
  ['a refusal', { ok: false, error: { status: 401, message: 'message:login-required' } }],
]) {
  for (const storedToken of ['', 'token-of-somebody-else']) {
    test(`${name} for a login that is no longer stored changes nothing (stored: "${storedToken}")`, async () => {
      const { calls, actions } = fakeRenewal(result, storedToken);
      const { ok, error } = await renewSession('old-token', actions);
      assert.deepEqual([ok, calls.saved], [false, []]);

      // A failure of the session would log out whoever is logged in now.
      assert.notEqual(error.message, 'message:login-required');
    });
  }
}

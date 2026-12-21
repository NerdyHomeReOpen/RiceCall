import assert from 'node:assert/strict';
import { test } from 'node:test';

const { renewSession } = await import('@/main/auth/renewal');
const { createApiFailureHandler } = await import('@/utils/api-failure-table');
const { ApiError } = await import('@/shared/api-error');

// The main process's own table, with actions that only count, and a token check that answers as given.
function fakeRenewal(verify) {
  const calls = { logout: 0, update: 0, alert: [], error: [], saved: [] };

  const handleFailure = createApiFailureHandler({
    logout: async () => void calls.logout++,
    openUpdate: () => void calls.update++,
    openAlert: (message) => void calls.alert.push(message),
    openError: (message) => void calls.error.push(message),
  });

  const actions = {
    verify,
    saveToken: (token) => void calls.saved.push(token),
    logout: async () => void calls.logout++,
    handleFailure,
  };

  return { calls, actions };
}

const refusedWith = (failure) => async () => {
  throw new ApiError(failure);
};

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('a renewal refused for the version opens the update instead of logging out', async () => {
  const failure = { status: 400, message: 'message:version-too-low' };
  const { calls, actions } = fakeRenewal(refusedWith(failure));
  await assert.rejects(renewSession('old-token', actions), (e) => e instanceof ApiError && e.failure === failure);
  await settle();
  assert.equal(calls.update, 1);
  assert.equal(calls.logout, 0);
  assert.deepEqual(calls.error, []);
});

test('a renewal refused for a suspended account logs out once and shows the reason', async () => {
  const failure = { status: 403, message: 'message:account-suspended', data: { suspendedUntil: -1 } };
  const { calls, actions } = fakeRenewal(refusedWith(failure));
  await assert.rejects(renewSession('old-token', actions), (e) => e instanceof ApiError && e.failure === failure);
  await settle();
  assert.equal(calls.logout, 1);
  assert.deepEqual(calls.alert, ['message:account-suspended']);
});

test('a rejected token logs out', async () => {
  const { calls, actions } = fakeRenewal(refusedWith({ status: 401, message: 'message:login-required' }));
  assert.equal(await renewSession('old-token', actions), false);
  assert.equal(calls.logout, 1);
});

test('a renewal that never reached Main Service keeps the session', async () => {
  const { calls, actions } = fakeRenewal(async () => {
    throw new TypeError('fetch failed');
  });

  assert.equal(await renewSession('old-token', actions), false);
  assert.equal(calls.logout, 0);
  assert.equal(calls.update, 0);
});

test('a renewed token is saved', async () => {
  const { calls, actions } = fakeRenewal(async () => ({ success: true, token: 'new-token' }));
  assert.equal(await renewSession('old-token', actions), true);
  assert.deepEqual(calls.saved, ['new-token']);
  assert.equal(calls.logout, 0);
});

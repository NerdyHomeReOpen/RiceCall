import assert from 'node:assert/strict';
import { test } from 'node:test';

const { createApiFailureHandler, toFailure } = await import('@/utils/api-failure-table');
const { ApiError } = await import('@/shared/api-error');

function fakeActions() {
  const calls = { logout: 0, update: 0, alert: [], error: [], order: [] };

  const actions = {
    logout: async () => {
      calls.logout++;
      calls.order.push('logout');
      await new Promise((resolve) => setImmediate(resolve));
    },
    openUpdate: () => {
      calls.update++;
      calls.order.push('update');
    },
    openAlert: (message, parameter) => {
      calls.alert.push([message, parameter]);
      calls.order.push('alert');
    },
    openError: (message, parameter) => {
      calls.error.push([message, parameter]);
      calls.order.push('error');
    },
  };

  return { calls, handle: createApiFailureHandler(actions) };
}

test('a wrong password (401) does not log out and shows the error dialog', async () => {
  const { calls, handle } = fakeActions();
  await handle({ status: 401, message: 'message:invalid-account-or-password' }, { method: 'POST' });
  assert.equal(calls.logout, 0);
  assert.deepEqual(calls.error, [['message:invalid-account-or-password', {}]]);
});

test('login-required logs out once, even when two failures arrive together', async () => {
  const { calls, handle } = fakeActions();
  const failure = { status: 401, message: 'message:login-required' };
  await Promise.all([handle(failure, { method: 'GET' }), handle(failure, { method: 'POST' })]);
  assert.equal(calls.logout, 1);
  assert.deepEqual(calls.error, []);
  assert.deepEqual(calls.alert, []);
});

test('version-too-low opens the update window and no error dialog', async () => {
  const { calls, handle } = fakeActions();
  await handle({ status: 400, message: 'message:version-too-low' }, { method: 'POST' });
  assert.equal(calls.update, 1);
  assert.equal(calls.logout, 0);
  assert.deepEqual(calls.error, []);
});

test('a suspended account logs out and shows the reason with the suspension end in an alert', async () => {
  const { calls, handle } = fakeActions();
  const suspendedUntil = 1767225600000;
  await handle({ status: 403, message: 'message:account-suspended', data: { suspendedUntil } }, { method: 'POST' });
  assert.equal(calls.logout, 1);
  assert.deepEqual(calls.alert, [['message:account-suspended', { suspendedUntil: new Date(suspendedUntil).toLocaleString() }]]);
  assert.deepEqual(calls.error, []);

  // The alert is opened after logout starts, since logging out closes every popup.
  assert.deepEqual(calls.order, ['logout', 'alert']);
});

test('an unactivated account logs out and shows the reason', async () => {
  const { calls, handle } = fakeActions();
  await handle({ status: 403, message: 'message:unactivated-account' }, { method: 'POST' });
  assert.equal(calls.logout, 1);
  assert.deepEqual(calls.alert, [['message:unactivated-account', {}]]);
});

test('a failed read that the screen does not handle opens no window', async () => {
  const { calls, handle } = fakeActions();
  await handle({ status: 500, message: 'message:get-data-failed' }, { method: 'GET' });
  assert.deepEqual(calls.order, []);
});

test('the same failure on a write opens the error dialog', async () => {
  const { calls, handle } = fakeActions();
  await handle({ status: 500, message: 'message:get-data-failed' }, { method: 'POST' });
  assert.deepEqual(calls.error, [['message:get-data-failed', {}]]);
});

test('rate limiting shows the message with the seconds to wait, even on a read', async () => {
  const { calls, handle } = fakeActions();
  await handle({ status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } }, { method: 'GET' });
  await handle({ status: 429, message: 'message:blocked-by-guest-text-gap-seconds', data: { retryAfterSeconds: 3 } }, { method: 'POST' });

  assert.deepEqual(calls.error, [
    ['message:too-many-requests', { seconds: 5 }],
    ['message:blocked-by-guest-text-gap-seconds', { seconds: 3 }],
  ]);
});

test('a failure the caller handles opens no error dialog', async () => {
  const { calls, handle } = fakeActions();
  await handle({ status: 401, message: 'message:invalid-account-or-password' }, { method: 'POST', isHandledByScreen: true });
  await handle({ status: 429, message: 'message:too-many-requests' }, { method: 'POST', isHandledByScreen: true });
  assert.deepEqual(calls.error, []);
});

test('a failure the caller handles still logs out, updates or explains an unusable account', async () => {
  const { calls, handle } = fakeActions();
  await handle({ status: 401, message: 'message:login-required' }, { method: 'GET', isHandledByScreen: true });
  await handle({ status: 400, message: 'message:version-too-low' }, { method: 'POST', isHandledByScreen: true });
  await handle({ status: 403, message: 'message:account-suspended' }, { method: 'POST', isHandledByScreen: true });
  assert.equal(calls.logout, 2);
  assert.equal(calls.update, 1);
  assert.deepEqual(calls.alert, [['message:account-suspended', {}]]);
});

test('an ApiError gives its failure and anything else counts as no response', () => {
  const failure = { status: 404, message: 'message:user-not-found' };
  assert.deepEqual(toFailure(new ApiError(failure)), failure);
  assert.deepEqual(toFailure(new TypeError('Failed to fetch')), { status: 0, message: 'message:service-unavailable' });
});

test('a logout that fails does not reject the handler, and the next session failure logs out again', async () => {
  let logouts = 0;

  const handle = createApiFailureHandler({
    logout: async () => {
      logouts++;
      throw new Error('window gone');
    },
    openUpdate: () => {},
    openAlert: () => {},
    openError: () => {},
  });

  await handle({ status: 401, message: 'message:login-required' }, { method: 'GET' });
  await handle({ status: 403, message: 'message:account-suspended' }, { method: 'POST' });
  assert.equal(logouts, 2);
});

test("the main process loads the table without the screens' ipc modules", async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/utils/api-failure-table.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /from '@\/main/);
});

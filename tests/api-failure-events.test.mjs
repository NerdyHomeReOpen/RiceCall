import assert from 'node:assert/strict';
import { test } from 'node:test';

const { emitApiFailure, onApiFailure } = await import('@/api/failure-events');
const { createApiFailureListener } = await import('@/main/api/failures');
const { toFailureDialog } = await import('@/utils/failure-message');
const { CENTRAL_FAILURES } = await import('@/shared/api-error');

function fakeActions({ failLogout = false } = {}) {
  const calls = { logout: 0, update: 0, alert: [], order: [] };
  const release = { logout: () => {} };

  const actions = {
    logout: () => {
      calls.logout++;
      calls.order.push('logout');

      return new Promise((resolve, reject) => {
        release.logout = () => (failLogout ? reject(new Error('window gone')) : resolve());
      });
    },
    openUpdate: () => {
      calls.update++;
      calls.order.push('update');
    },
    openAlert: (dialog) => {
      calls.alert.push(dialog);
      calls.order.push('alert');
    },
  };

  return { calls, release, listener: createApiFailureListener(actions) };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));
const loginRequired = () => ({ status: 401, message: 'message:login-required' });

test('one failure object is announced once', () => {
  const heard = [];
  const off = onApiFailure((failure) => heard.push(failure));
  const failure = loginRequired();

  emitApiFailure(failure);
  emitApiFailure(failure);
  off();

  assert.deepEqual(heard, [failure]);
});

test('a listener that throws does not reach the emitter or the next listener', async () => {
  const heard = [];
  const offThrowing = onApiFailure(() => {
    throw new Error('listener broke');
  });
  const offRejecting = onApiFailure(async () => {
    throw new Error('async listener broke');
  });
  const offNext = onApiFailure((failure) => heard.push(failure));
  const failure = loginRequired();

  assert.doesNotThrow(() => emitApiFailure(failure));
  await settle();
  offThrowing();
  offRejecting();
  offNext();

  assert.deepEqual(heard, [failure]);
});

test('failures that arrive together log out once', async () => {
  const { calls, release, listener } = fakeActions();

  listener(loginRequired());
  listener(loginRequired());
  listener(loginRequired());
  assert.equal(calls.logout, 1);

  release.logout();
  await settle();
});

test('a second logout runs after the first one ended', async () => {
  const { calls, release, listener } = fakeActions();

  listener(loginRequired());
  release.logout();
  await settle();
  listener(loginRequired());
  assert.equal(calls.logout, 2);

  release.logout();
  await settle();
});

test('a second logout runs after a rejected logout', async () => {
  const { calls, release, listener } = fakeActions({ failLogout: true });

  listener(loginRequired());
  release.logout();
  await settle();
  listener(loginRequired());
  assert.equal(calls.logout, 2);

  release.logout();
  await settle();
});

test('a suspended account logs out before the alert opens', async () => {
  const { calls, release, listener } = fakeActions();

  listener({ status: 403, message: 'message:account-suspended', data: { suspendedUntil: -1 } });

  assert.deepEqual(calls.order, ['logout', 'alert']);
  assert.deepEqual(calls.alert, [{ message: 'message:account-suspended', parameter: { suspendedUntil: -1 } }]);

  release.logout();
  await settle();
});

test('the alert still opens when a logout is already pending', async () => {
  const { calls, release, listener } = fakeActions();

  listener(loginRequired());
  listener({ status: 403, message: 'message:unactivated-account' });

  assert.equal(calls.logout, 1);
  assert.deepEqual(calls.alert, [{ message: 'message:unactivated-account', parameter: {} }]);

  release.logout();
  await settle();
});

test('an old version opens the update and keeps the session', () => {
  const { calls, listener } = fakeActions();

  listener({ status: 400, message: 'message:version-too-low' });

  assert.equal(calls.update, 1);
  assert.equal(calls.logout, 0);
  assert.deepEqual(calls.alert, []);
});

test('any other failure does nothing', () => {
  const { calls, listener } = fakeActions();

  listener({ status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } });

  assert.deepEqual(calls.order, []);
});

test('toFailureDialog adds the seconds to wait', () => {
  const failure = { status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } };
  assert.deepEqual(toFailureDialog(failure), { message: 'message:too-many-requests', parameter: { seconds: 5 } });
});

for (const message of CENTRAL_FAILURES) {
  test(`toFailureDialog is null for ${message}`, () => {
    assert.equal(toFailureDialog({ status: 400, message }), null);
  });
}

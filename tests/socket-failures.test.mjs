import assert from 'node:assert/strict';
import { test } from 'node:test';

const { emitWithRetry, handleConnectError } = await import('@/main/socket/failures');
const { fromAck, listenSocketFailures } = await import('@/utils/api-failure');
const { ApiError } = await import('@/shared/api-error');

// What Main Service passes to next() when it refuses a handshake.
const refusedHandshake = (failure) => Object.assign(new Error(failure.message), { data: failure });

function fakeConnectActions() {
  const calls = { renewals: 0, reconnects: 0, broadcasts: [] };

  return {
    calls,
    actions: {
      renewToken: async () => (calls.renewals++, true),
      reconnect: () => calls.reconnects++,
      broadcast: (...args) => calls.broadcasts.push(args),
    },
  };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('a handshake refused with login-required renews the token and reconnects', async () => {
  const { calls, actions } = fakeConnectActions();
  handleConnectError(refusedHandshake({ status: 401, message: 'message:login-required' }), actions);
  await settle();
  assert.equal(calls.renewals, 1);
  assert.equal(calls.reconnects, 1);
  assert.deepEqual(calls.broadcasts, []);
});

test('a handshake refused with version-too-low is sent to the screens as its ApiFailure', async () => {
  const { calls, actions } = fakeConnectActions();
  const failure = { status: 400, message: 'message:version-too-low' };
  handleConnectError(refusedHandshake(failure), actions);
  await settle();
  assert.equal(calls.renewals, 0);
  assert.deepEqual(calls.broadcasts, [['connect_error', failure]]);
});

test('a connection that never reached Main Service is a status 0 failure', async () => {
  const { calls, actions } = fakeConnectActions();
  handleConnectError(new Error('websocket error'), actions);
  assert.deepEqual(calls.broadcasts, [['connect_error', { status: 0, message: 'message:service-unavailable' }]]);
});

function fakeSocket(answer) {
  const emits = [];

  return {
    emits,
    socket: {
      connected: true,
      timeout: () => ({
        emit: (event, payload, callback) => {
          emits.push(event);
          answer(callback);
        },
      }),
    },
  };
}

test('an emit that times out answers a request-timeout ACK', async () => {
  const { socket, emits } = fakeSocket((callback) => callback(new Error('operation has timed out')));
  const ack = await emitWithRetry(() => socket, 'sendShowGift', {}, { retries: 2, timeoutMs: 10 });
  assert.deepEqual(ack, { ok: false, error: { status: 0, message: 'message:request-timeout' } });
  assert.equal(emits.length, 3);
});

test('an emit without a connection answers a service-unavailable ACK', async () => {
  const ack = await emitWithRetry(() => null, 'sendShowGift', {});
  assert.deepEqual(ack, { ok: false, error: { status: 0, message: 'message:service-unavailable' } });
});

test('an emit passes Main Service ACK through unchanged', async () => {
  const failure = { status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } };
  const { socket } = fakeSocket((callback) => callback(null, { ok: false, error: failure }));
  assert.deepEqual(await emitWithRetry(() => socket, 'sendShowGift', {}), { ok: false, error: failure });
});

function fakeSocketEvents() {
  const listeners = {};

  return {
    emit: (event, failure) => listeners[event]?.(failure),
    socket: {
      on: (event, callback) => {
        listeners[event] = callback;
        return () => delete listeners[event];
      },
    },
  };
}

test('the socket error event goes to the central handler as a write', () => {
  const handled = [];
  const events = fakeSocketEvents();
  const failure = { status: 403, message: 'message:permission-denied' };
  listenSocketFailures(events.socket, async (...args) => void handled.push(args));
  events.emit('error', failure);
  assert.deepEqual(handled, [[failure, { method: 'POST' }]]);
});

test('a refused handshake reaches the central handler without a prompt for a lost connection', () => {
  const handled = [];
  const events = fakeSocketEvents();
  const failure = { status: 400, message: 'message:version-too-low' };
  listenSocketFailures(events.socket, async (...args) => void handled.push(args));
  events.emit('connect_error', failure);
  assert.deepEqual(handled, [[failure, { method: 'GET' }]]);
});

test('a failed ACK goes to the central handler and is thrown to the caller as ApiError', () => {
  const handled = [];
  const failure = { status: 403, message: 'message:account-suspended' };

  assert.throws(
    () => fromAck({ ok: false, error: failure }, async (...args) => void handled.push(args)),
    (e) => e instanceof ApiError && e.failure === failure,
  );

  assert.deepEqual(handled, [[failure, { method: 'POST', isHandledByCaller: true }]]);
  assert.deepEqual(fromAck({ ok: true, data: { viewer: null } }), { viewer: null });
});

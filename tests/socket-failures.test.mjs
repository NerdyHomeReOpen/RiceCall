import assert from 'node:assert/strict';
import { test } from 'node:test';

const { emitWithRetry, handleConnectError } = await import('@/main/socket/failures');
const { fromAck, listenSocketFailures } = await import('@/utils/api-failure');
const { ApiError } = await import('@/shared/api-error');
const { createApiFailureHandler } = await import('@/utils/api-failure-table');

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

test('a handshake whose renewal is refused neither reconnects nor rejects unhandled', async () => {
  const { calls, actions } = fakeConnectActions();

  actions.renewToken = async () => {
    throw new ApiError({ status: 400, message: 'message:version-too-low' });
  };

  handleConnectError(refusedHandshake({ status: 401, message: 'message:login-required' }), actions);
  await settle();
  assert.equal(calls.reconnects, 0);
  assert.deepEqual(calls.broadcasts, []);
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

const timedOut = (callback) => callback(new Error('operation has timed out'));

test('a write that times out is sent once and answers a request-timeout ACK', async () => {
  const { socket, emits } = fakeSocket(timedOut);
  const ack = await emitWithRetry(() => socket, 'sendShowGift', {}, 'POST');
  assert.deepEqual(ack, { ok: false, error: { status: 0, message: 'message:request-timeout' } });
  assert.equal(emits.length, 1);
});

test('a read that times out is retried three times, waiting before each retry', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { socket, emits } = fakeSocket(timedOut);
  let ack = null;
  const sending = emitWithRetry(() => socket, 'getShowViewer', {}, 'GET').then((result) => (ack = result));

  const flush = async () => {
    for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
  };

  await flush();
  assert.equal(emits.length, 1);

  // retryDelayMs(0) is at least 500 ms, so nothing is resent before it.
  t.mock.timers.tick(499);

  await flush();
  assert.equal(emits.length, 1);

  for (let i = 0; i < 5; i++) {
    t.mock.timers.tick(10_000);
    await flush();
  }

  await sending;
  assert.equal(emits.length, 4);
  assert.deepEqual(ack, { ok: false, error: { status: 0, message: 'message:request-timeout' } });
});

test('a write is resent only after an explicit 503 ACK', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const unavailable = { status: 503, message: 'message:service-unavailable' };
  let answers = 0;
  const { socket, emits } = fakeSocket((callback) => (answers++ === 0 ? callback(null, { ok: false, error: unavailable }) : callback(null, { ok: true, data: {} })));
  const sending = emitWithRetry(() => socket, 'sendShowGift', {}, 'POST');
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.tick(10_000);
  assert.deepEqual(await sending, { ok: true, data: {} });
  assert.equal(emits.length, 2);
});

test('every ack event is classified as a read or a write', async () => {
  const { EMIT_EVENTS, EMIT_EVENT_METHODS } = await import('@/configs/socket');
  assert.deepEqual(Object.keys(EMIT_EVENT_METHODS).sort(), [...EMIT_EVENTS].sort());
  assert.equal(EMIT_EVENT_METHODS.getShowViewer, 'GET');
  for (const event of ['sendShowGift', 'createSfuTransport', 'connectSfuTransport', 'createSfuProducer', 'createSfuConsumer']) assert.equal(EMIT_EVENT_METHODS[event], 'POST', event);
});

test('an emit without a connection answers a service-unavailable ACK', async () => {
  const ack = await emitWithRetry(() => null, 'sendShowGift', {}, 'POST');
  assert.deepEqual(ack, { ok: false, error: { status: 0, message: 'message:service-unavailable' } });
});

test('an emit passes Main Service ACK through unchanged', async () => {
  const failure = { status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } };
  const { socket } = fakeSocket((callback) => callback(null, { ok: false, error: failure }));
  assert.deepEqual(await emitWithRetry(() => socket, 'sendShowGift', {}, 'POST'), { ok: false, error: failure });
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

test('a version-too-low error event opens the update and does not log out', async () => {
  const calls = { logout: 0, update: 0, error: 0 };
  const events = fakeSocketEvents();

  const handle = createApiFailureHandler({
    logout: async () => void calls.logout++,
    openUpdate: () => void calls.update++,
    openAlert: () => {},
    openError: () => void calls.error++,
  });

  listenSocketFailures(events.socket, handle);
  events.emit('error', { status: 400, message: 'message:version-too-low' });
  await settle();
  assert.deepEqual(calls, { logout: 0, update: 1, error: 0 });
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

  assert.deepEqual(handled, [[failure, { method: 'POST', isHandledByScreen: true }]]);
  assert.deepEqual(fromAck({ ok: true, data: { viewer: null } }), { viewer: null });
});

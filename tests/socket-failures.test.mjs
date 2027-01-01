import assert from 'node:assert/strict';
import { test } from 'node:test';

const { onApiFailure } = await import('@/api/failure-events');
const { createReconnectTimer, emitWithRetry, handleConnectError, handleSocketError, reconnectUnlessReplaced, showRefusal } = await import('@/main/socket/failures');
const { RECONNECT_DELAY_MAX_MS } = await import('@/configs/socket');

// What Main Service passes to next() when it refuses a handshake.
const refusedHandshake = (failure) => Object.assign(new Error(failure.message), { data: failure });

function fakeConnectActions(t, renewal) {
  const calls = { renewals: 0, reconnects: 0, delayed: 0, events: [], dialogs: [] };
  t.after(onApiFailure((failure) => calls.events.push(failure)));

  const actions = {
    renewToken: async () => (calls.renewals++, renewal),
    reconnect: () => void calls.reconnects++,
    reconnectLater: () => void calls.delayed++,
    openError: (dialog) => void calls.dialogs.push(dialog),
  };

  return { calls, actions };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('a renewed token reconnects', async (t) => {
  const { calls, actions } = fakeConnectActions(t, { ok: true, data: null });
  handleConnectError(refusedHandshake({ status: 401, message: 'message:login-required' }), actions);
  await settle();
  assert.deepEqual(calls, { renewals: 1, reconnects: 1, delayed: 0, events: [], dialogs: [] });
});

test('a refused renewal announces its own failure', async (t) => {
  const renewalFailure = { status: 403, message: 'message:account-suspended', data: { suspendedUntil: -1 } };
  const { calls, actions } = fakeConnectActions(t, { ok: false, error: renewalFailure });
  handleConnectError(refusedHandshake({ status: 401, message: 'message:login-required' }), actions);
  await settle();
  assert.deepEqual(calls, { renewals: 1, reconnects: 0, delayed: 0, events: [renewalFailure], dialogs: [] });
});

test('a central refusal is announced without renewing or a dialog', async (t) => {
  const { calls, actions } = fakeConnectActions(t, { ok: true, data: null });
  const failure = { status: 403, message: 'message:account-suspended' };
  handleConnectError(refusedHandshake(failure), actions);
  await settle();
  assert.deepEqual(calls, { renewals: 0, reconnects: 0, delayed: 0, events: [failure], dialogs: [] });
});

test('a refusal that is not central is announced and opens the error dialog', async (t) => {
  const { calls, actions } = fakeConnectActions(t, { ok: true, data: null });
  const failure = { status: 429, message: 'message:too-many-accounts-login' };
  handleConnectError(refusedHandshake(failure), actions);
  await settle();
  assert.deepEqual(calls, { renewals: 0, reconnects: 0, delayed: 0, events: [failure], dialogs: [{ message: 'message:too-many-accounts-login', parameter: {} }] });
});

for (const status of [500, 503]) {
  test(`a connection that Main Service could not check (${status}) is tried again without a dialog`, async (t) => {
    const { calls, actions } = fakeConnectActions(t);
    const failure = { status, message: 'message:socket-error' };
    handleConnectError(refusedHandshake(failure), actions);
    await settle();
    assert.deepEqual(calls, { renewals: 0, reconnects: 0, delayed: 1, events: [failure], dialogs: [] });
  });
}

for (const random of [0, 0.999]) {
  test(`every wait is longer than the one before, up to the longest one, with ${random} of the spread`, (t) => {
    t.mock.method(Math, 'random', () => random);
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let reconnects = 0;
    const timer = createReconnectTimer(() => void reconnects++);

    const measure = () => {
      const before = reconnects;
      timer.start();
      let waited = 0;
      for (; reconnects === before; waited += 100) t.mock.timers.tick(100);
      return waited;
    };

    const waits = Array.from({ length: 7 }, measure);
    assert.ok(waits[0] >= 1000 && waits[0] <= 1600, waits.join());
    for (let i = 1; i < 5; i++) assert.ok(waits[i] > waits[i - 1], waits.join());

    assert.ok(
      waits.every((wait) => wait <= RECONNECT_DELAY_MAX_MS + 100),
      waits.join(),
    );

    timer.reset();
    assert.equal(measure(), waits[0]);
  });
}

test('a lost connection is announced without a dialog', async (t) => {
  const { calls, actions } = fakeConnectActions(t, { ok: true, data: null });
  handleConnectError(new Error('websocket error'), actions);
  assert.deepEqual(calls.dialogs, []);
});

test('a renewal lost to the network reconnects after the longest reconnection delay', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const renewalFailure = { status: 0, message: 'message:service-unavailable' };
  const { calls, actions } = fakeConnectActions(t, { ok: false, error: renewalFailure });
  handleConnectError(refusedHandshake({ status: 401, message: 'message:login-required' }), actions);
  await settle();
  assert.deepEqual(calls, { renewals: 1, reconnects: 0, delayed: 0, events: [renewalFailure], dialogs: [] });
  t.mock.timers.tick(RECONNECT_DELAY_MAX_MS - 1);
  assert.equal(calls.reconnects, 0);
  t.mock.timers.tick(1);
  assert.deepEqual(calls, { renewals: 1, reconnects: 1, delayed: 0, events: [renewalFailure], dialogs: [] });
});

test('a central renewal failure never reconnects', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { calls, actions } = fakeConnectActions(t, { ok: false, error: { status: 401, message: 'message:login-required' } });
  handleConnectError(refusedHandshake({ status: 401, message: 'message:login-required' }), actions);
  await settle();
  t.mock.timers.tick(RECONNECT_DELAY_MAX_MS * 2);
  assert.equal(calls.reconnects, 0);
});

test('only the socket that was refused reconnects', () => {
  const fakeSocket = () => ({
    connects: 0,
    connect() {
      this.connects++;
    },
  });

  const refused = fakeSocket();
  const next = fakeSocket();
  reconnectUnlessReplaced(() => refused, refused);
  assert.equal(refused.connects, 1);

  // Logout closed it.
  reconnectUnlessReplaced(() => null, refused);

  assert.equal(refused.connects, 1);

  // A new login opened another one meanwhile.
  reconnectUnlessReplaced(() => next, refused);

  assert.deepEqual([refused.connects, next.connects], [1, 0]);
});

test('a connection that never reached Main Service is a status 0 failure', async (t) => {
  const { calls, actions } = fakeConnectActions(t, { ok: true, data: null });
  handleConnectError(new Error('websocket error'), actions);
  assert.deepEqual(calls.events, [{ status: 0, message: 'message:service-unavailable' }]);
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

test('a failed acknowledgement is announced once after its retries', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const events = [];
  t.after(onApiFailure((failure) => events.push(failure)));
  const unavailable = { status: 503, message: 'message:service-unavailable' };
  const { socket, emits } = fakeSocket((callback) => callback(null, { ok: false, error: unavailable }));
  const sending = emitWithRetry(() => socket, 'getShowViewer', {}, 'GET');

  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) await new Promise((resolve) => setImmediate(resolve));
    t.mock.timers.tick(10_000);
  }

  const ack = await sending;
  assert.equal(emits.length, 4);
  assert.equal(events.length, 1);
  assert.equal(events[0], ack.error);
});

test('an emit without a connection is announced', async (t) => {
  const events = [];
  t.after(onApiFailure((failure) => events.push(failure)));
  const ack = await emitWithRetry(() => null, 'sendShowGift', {}, 'POST');
  assert.deepEqual(events, [ack.error]);
});

test('an acknowledged emit announces nothing', async (t) => {
  const events = [];
  t.after(onApiFailure((failure) => events.push(failure)));
  const { socket } = fakeSocket((callback) => callback(null, { ok: true, data: {} }));
  assert.deepEqual(await emitWithRetry(() => socket, 'sendShowGift', {}, 'POST'), { ok: true, data: {} });
  assert.deepEqual(events, []);
});

function fakeErrorEvent(t) {
  const calls = { events: [], dialogs: [], alerts: [] };
  t.after(onApiFailure((failure) => calls.events.push(failure)));
  return { calls, openError: (dialog) => void calls.dialogs.push(dialog), openAlert: (dialog) => void calls.alerts.push(dialog) };
}

test('a failure that no action has caused opens the error dialog', (t) => {
  const { calls, openError } = fakeErrorEvent(t);
  const failure = { status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } };
  handleSocketError(failure, openError);
  assert.deepEqual(calls, { events: [failure], dialogs: [{ message: 'message:too-many-requests', parameter: { seconds: 5 } }], alerts: [] });
});

test('a central failure on the error event is announced only', (t) => {
  const { calls, openError } = fakeErrorEvent(t);
  const failure = { status: 400, message: 'message:version-too-low' };
  handleSocketError(failure, openError);
  assert.deepEqual(calls, { events: [failure], dialogs: [], alerts: [] });
});

// Until 0.6.0 Main Service opened a plain message for these itself.
test('what Main Service does not allow at the moment is told in a plain message, any other refusal as an error', async (t) => {
  const { PLAIN_REFUSALS } = await import('@/configs/socket');
  const { calls, ...actions } = fakeErrorEvent(t);
  for (const message of [...PLAIN_REFUSALS, 'message:permission-denied', 'message:version-too-low']) showRefusal({ status: 403, message }, actions);

  assert.deepEqual(
    calls.alerts.map(({ message }) => message),
    PLAIN_REFUSALS,
  );

  assert.deepEqual(calls.dialogs, [{ message: 'message:permission-denied', parameter: {} }]);
  assert.equal(calls.events.length, PLAIN_REFUSALS.length + 2);
  assert.equal(PLAIN_REFUSALS.length, 10);
});

test('an error event that is not a failure is dropped', (t) => {
  const { calls, openError } = fakeErrorEvent(t);
  for (const payload of [undefined, null, 'oops', { status: '403' }, new Error('boom')]) handleSocketError(payload, openError);
  assert.deepEqual(calls, { events: [], dialogs: [], alerts: [] });
});

for (const [event, isWritten] of [
  ['sendShowGift', true],
  ['createSfuTransport', false],
  ['connectSfuTransport', false],
  ['createSfuProducer', false],
  ['createSfuConsumer', false],
]) {
  test(`${event} writes ${isWritten ? 'what it asks and what comes back' : 'nothing, since the voice writes about it'}`, async (t) => {
    const lines = [];
    for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, (...args) => void lines.push(args.join(' ')));
    const answer = (ack) => ({ connected: true, timeout: () => ({ emit: (_event, _payload, callback) => callback(null, ack) }) });
    await emitWithRetry(() => answer({ ok: true, data: null }), event, {}, 'POST');
    await emitWithRetry(() => answer({ ok: false, error: { status: 403, message: 'message:permission-denied' } }), event, {}, 'POST');

    assert.deepEqual(
      lines.map((line) => line.match(/Socket (emitting|acknowledged|emit)/)?.[1]),
      isWritten ? ['emitting', 'acknowledged', 'emitting', 'emit'] : [],
    );
  });
}

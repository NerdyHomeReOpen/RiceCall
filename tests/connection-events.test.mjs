import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SOCKET_RECONNECT_DELAY_MS, startApp } from './main-process-stubs.mjs';
import { openTab } from './web-page-stubs.mjs';

const { sendGoodbye, sendHeartbeat } = await import('@/main/socket/connection-events');

// A socket that keeps what it is asked to send. `answer` is what Socket.IO does with the last one.
function createSocket(t) {
  for (const method of ['info', 'warn', 'log']) t.mock.method(console, method, () => {});
  const sent = [];
  let answer;

  const emit = (...message) => {
    answer = typeof message.at(-1) === 'function' ? message.pop() : undefined;
    sent.push(message);
  };

  return { sent, emit, timeout: (ms) => ({ emit: (...message) => emit(ms, ...message) }), answer: (...args) => answer(...args) };
}

test('a heartbeat tells how long the answer took', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const socket = createSocket(t);
  const heard = [];
  sendHeartbeat(socket, 7, (heartbeat) => void heard.push(heartbeat));
  assert.deepEqual(socket.sent, [[5000, 'heartbeat', { seq: 7 }]]);
  t.mock.timers.tick(42);
  socket.answer(null, { seq: 7, t: 1 });
  assert.deepEqual(heard, [{ seq: 7, latency: 42 }]);
});

test('a heartbeat without an answer tells nothing', (t) => {
  const socket = createSocket(t);
  const heard = [];
  sendHeartbeat(socket, 1, (heartbeat) => void heard.push(heartbeat));
  socket.answer(new Error('operation has timed out'));
  assert.deepEqual(heard, []);
});

test('who leaves says so without waiting for an answer', (t) => {
  const socket = createSocket(t);
  sendGoodbye(socket);
  assert.deepEqual(socket.sent, [['disconnectUser']]);
});

const HEARTBEAT_INTERVAL_MS = 30_000;

const VERSIONS = {
  desktop: async (t) => {
    const app = await startApp(t, { token: 'token' });

    return {
      heartbeats: app.heartbeats,
      wait: app.wait,
      reconnect: async () => {
        app.breakConnection();
        await app.wait(SOCKET_RECONNECT_DELAY_MS);
      },
    };
  },
  web: async (t) => {
    const tab = openTab(t, { token: 'kept' });
    await tab.load('/');
    await tab.answer(200, { message: 'success', data: { token: 'token' } });
    tab.receive('connect');

    return {
      heartbeats: tab.heartbeats,
      wait: async (ms) => t.mock.timers.tick(ms),
      reconnect: async () => {
        tab.receive('disconnect', 'transport close');
        tab.receive('connect');
      },
    };
  },
};

for (const [name, connect] of Object.entries(VERSIONS)) {
  test(`${name}: the first heartbeat is sent as soon as there is a connection, also after one was lost`, async (t) => {
    const { heartbeats, reconnect } = await connect(t);
    assert.equal(heartbeats.length, 1);
    await reconnect();
    assert.equal(heartbeats.length, 2);
  });

  test(`${name}: every heartbeat has the next number`, async (t) => {
    const { heartbeats, wait, reconnect } = await connect(t);
    await wait(HEARTBEAT_INTERVAL_MS);
    await wait(HEARTBEAT_INTERVAL_MS);
    await reconnect();
    await wait(HEARTBEAT_INTERVAL_MS);
    assert.deepEqual(heartbeats, [1, 2, 3, 4, 5]);
  });
}

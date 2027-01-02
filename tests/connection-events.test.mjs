import assert from 'node:assert/strict';
import { test } from 'node:test';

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

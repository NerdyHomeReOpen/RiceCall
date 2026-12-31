// Main Service can fail to check a connection, as when it cannot read its database for a moment. The App goes on trying until it is back.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

async function open(t) {
  const app = await startApp(t);
  const { socket } = globalThis.mainProcessStubs;
  const { connect } = socket;
  let attempts = 0;
  let refusal = null;

  // As in Socket.IO, a refusal ends the connection and nothing connects again by itself.
  socket.connect = () => {
    attempts++;
    if (!refusal) return connect();
    socket.connected = false;
    socket.emit('connect_error', Object.assign(new Error(refusal.message), { data: refusal }));
  };

  return {
    ...app,
    attempts: () => attempts,
    isConnected: () => socket.connected,
    // The connection is lost, and the next ones are refused with this until it is null.
    refuse: (failure) => void (refusal = failure),
    lose: () => {
      socket.connected = false;
      socket.connect();
    },
  };
}

test('the App connects by itself once Main Service is back, and asks less and less often until then', async (t) => {
  const app = await open(t);
  app.refuse({ status: 500, message: 'message:socket-error' });
  app.lose();
  const counts = [];

  for (let i = 0; i < 4; i++) {
    const before = app.attempts();
    for (let second = 0; second < 15; second++) await app.wait(1000);
    counts.push(app.attempts() - before);
  }

  assert.ok(counts[0] > counts[1] && counts.at(-1) >= 0 && app.attempts() >= 5, counts.join());
  assert.deepEqual(Object.keys(app.popups()), []);
  app.refuse(null);
  for (let second = 0; second < 21; second++) await app.wait(1000);
  assert.equal(app.isConnected(), true);
});

for (const [name, failure] of [
  ['an old version', { status: 400, message: 'message:version-too-low' }],
  ['too many accounts', { status: 403, message: 'message:too-many-accounts-login' }],
]) {
  test(`a refusal is final: ${name}`, async (t) => {
    const app = await open(t);
    app.refuse(failure);
    app.lose();
    const before = app.attempts();
    for (let second = 0; second < 60; second++) await app.wait(1000);
    assert.equal(app.attempts(), before);
  });
}

test('nothing connects any more once the user has logged out', async (t) => {
  const app = await open(t);
  app.refuse({ status: 500, message: 'message:socket-error' });
  app.lose();
  await app.logout();
  const before = app.attempts();
  for (let second = 0; second < 60; second++) await app.wait(1000);
  assert.equal(app.attempts(), before);
});

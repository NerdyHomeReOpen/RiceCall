// The system does not always say that the network is back. New addresses of the computer say it too.
import assert from 'node:assert/strict';
import os from 'node:os';
import { test } from 'node:test';

import { startApp } from './main-process-stubs.mjs';

const { createAddressWatch } = await import('@/main/socket/address-watch');
const entry = (address, internal = false) => ({ address, internal, family: address.includes(':') ? 'IPv6' : 'IPv4' });
const LOOPBACK = { lo: [entry('127.0.0.1', true), entry('::1', true)] };

// An adapter that is always there, as virtual machines bring one along.
const VIRTUAL = { virtual: [entry('192.0.2.1')] };

const CABLE = { cable: [entry('198.51.100.7')] };
const CABLE_6 = { cable: [entry('198.51.100.7'), entry('2001:db8::7')] };

// What the computer has can be changed with `have`; `tries` are the seconds at which the connection was tried.
function start(t, { isAccepted = () => true } = {}) {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let interfaces = {};
  let reads = 0;
  let seconds = 0;
  const tries = [];

  t.mock.method(os, 'networkInterfaces', () => {
    reads++;
    return interfaces;
  });

  const watch = createAddressWatch(() => {
    if (!isAccepted(seconds)) return false;
    tries.push(seconds);
    return true;
  });

  return {
    ...watch,
    tries,
    reads: () => reads,
    have: (...parts) => void (interfaces = Object.assign({}, LOOPBACK, ...parts)),
    pass: (count) => {
      for (let i = 0; i < count; i++) {
        seconds++;
        t.mock.timers.tick(1_000);
      }
    },
  };
}

for (const [name, always] of [
  ['the only adapter', {}],
  ['one of several adapters', VIRTUAL],
]) {
  test(`when the address of ${name} comes back, the connection is tried within a second, once`, (t) => {
    const app = start(t);
    app.have(always);
    app.start();
    app.pass(20);
    assert.deepEqual(app.tries, []);
    app.have(always, CABLE);
    app.pass(10);
    assert.deepEqual(app.tries, [21]);
  });
}

test('an address that goes only after the break began, and comes back, is new again', (t) => {
  const app = start(t);
  app.have(VIRTUAL, CABLE);
  app.start();
  app.pass(2);
  app.have(VIRTUAL);
  app.pass(3);
  assert.deepEqual(app.tries, []);
  app.have(VIRTUAL, CABLE);
  app.pass(1);
  assert.deepEqual(app.tries, [6]);
});

test('without a new address nothing is tried, as when the line outside is down', (t) => {
  const app = start(t);
  app.have(VIRTUAL, CABLE);
  app.start();
  app.pass(300);
  assert.deepEqual(app.tries, []);
});

test('addresses that lead nowhere do not count, and the one that follows them does', (t) => {
  const app = start(t);
  app.have({});
  app.start();
  app.have({ cable: [entry('fe80::1'), entry('FE80::2'), entry('169.254.10.20')] });
  app.pass(3);
  assert.deepEqual(app.tries, []);
  app.have(CABLE);
  app.pass(1);
  assert.deepEqual(app.tries, [4]);
});

test('a second address that comes too early for another try is tried later, and not forgotten', (t) => {
  let triedAt = -Infinity;

  const app = start(t, {
    isAccepted: (seconds) => {
      if (seconds - triedAt < 5) return false;
      triedAt = seconds;
      return true;
    },
  });

  app.have({});
  app.start();
  app.have(CABLE);
  app.pass(1);
  app.have(CABLE_6);
  app.pass(20);
  assert.deepEqual(app.tries, [1, 6]);
});

test('it looks only between start and stop, however often it is started', (t) => {
  const app = start(t);
  app.have({});
  app.pass(5);
  assert.equal(app.reads(), 0);
  app.start();
  app.start();
  const before = app.reads();
  app.pass(5);
  assert.equal(app.reads() - before, 5);
  app.stop();
  app.have(CABLE);
  app.pass(5);
  assert.equal(app.reads() - before, 5);
  assert.deepEqual(app.tries, []);
});

// The desktop App with a connection. `lose` breaks it, and Socket.IO waits for its next attempt.
async function openApp(t, options) {
  let interfaces = { ...LOOPBACK, ...VIRTUAL, ...CABLE };
  let reads = 0;
  const app = await startApp(t, options);

  t.mock.method(os, 'networkInterfaces', () => {
    reads++;
    return interfaces;
  });

  return {
    ...app,
    reads: () => reads,
    have: (...parts) => void (interfaces = Object.assign({}, LOOPBACK, ...parts)),
    lose: () => {
      globalThis.mainProcessStubs.socket.connected = false;
      app.receive('disconnect', 'ping timeout');
    },
  };
}

test('the desktop App connects as soon as the network is back, and looks at the addresses only until then', async (t) => {
  const app = await openApp(t);
  await app.wait(10_000);
  assert.equal(app.reads(), 0);
  const count = app.countConnections();
  app.have(VIRTUAL);
  app.lose();
  await app.wait(1_000);
  await app.wait(1_000);
  assert.equal(app.countConnections(), count);
  app.have(VIRTUAL, CABLE);
  await app.wait(1_000);
  assert.equal(app.countConnections(), count + 1);
  const reads = app.reads();
  await app.wait(1_000);
  await app.wait(1_000);
  assert.equal(app.reads(), reads);
});

for (const [name, end] of [
  ['a logout', (app) => app.logout()],
  ['a login on another device, which ends the connection', (app) => app.endConnection()],
]) {
  test(`after ${name} a new address connects nobody`, async (t) => {
    const app = await openApp(t);
    app.have(VIRTUAL);
    await end(app);
    const count = app.countConnections();
    app.have(VIRTUAL, CABLE);
    for (let i = 0; i < 5; i++) await app.wait(1_000);
    assert.deepEqual([app.countConnections(), app.reads()], [count, 0]);
  });
}

// The page passes on what the system says.
for (const [name, end, more] of [
  ['who lost the connection', (app) => app.lose(), 1],
  ['nobody after a login on another device', (app) => app.endConnection(), 0],
]) {
  test(`when the system says that the network is back, it connects ${name}`, async (t) => {
    const app = await openApp(t);
    const count = app.countConnections();
    end(app);
    app.ipc.emit('retry-socket', {});
    await app.wait(10_000);
    assert.equal(app.countConnections(), count + more);
  });
}

test('a logout during a break ends the looking', async (t) => {
  const app = await openApp(t);
  app.have(VIRTUAL);
  app.lose();
  await app.wait(1_000);
  await app.logout();
  const count = app.countConnections();
  const reads = app.reads();
  app.have(VIRTUAL, CABLE);
  for (let i = 0; i < 5; i++) await app.wait(1_000);
  assert.deepEqual([app.countConnections(), app.reads()], [count, reads]);
});

// Main Service does not close the connection in time, or the network goes at the same moment.
test('quitting ends the looking, also when the connection is lost only then', async (t) => {
  const app = await openApp(t, { server: 'silent' });
  const quitting = app.quitApp();
  app.lose();
  await quitting;
  const reads = app.reads();
  for (let i = 0; i < 5; i++) await app.wait(1_000);
  assert.equal(app.reads(), reads);
});

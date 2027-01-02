// When the system says that the network is back, the connection is made at once. With the real Socket.IO client and a server that speaks the little of its language that is needed.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { io } from 'socket.io-client';

const { createNetworkRetry } = await import('@/main/socket/network-retry');
const { handleConnectError } = await import('@/main/socket/failures');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const until = async (check, ms = 2_000) => {
  for (let i = 0; i < ms / 10 && !check(); i++) await wait(10);
  return !!check();
};

// A client that waits longer between its attempts than any of these tests takes.
async function open(t, { waitMs = 30_000 } = {}) {
  let http = null;
  let port = 0;
  const heard = [];
  let connections = 0;

  // What the server answers to who enters, when it refuses them.
  let refusal = null;

  // Sends something to the client that came last.
  let say;

  // The language of Engine.IO over plain requests: 0 opens, 4 is a message, and in it 40 enters, 41 leaves and 44 refuses.
  const listen = async () => {
    const waiting = new Map();
    const queues = new Map();

    const send = (sid, text) => {
      queues.get(sid).push(text);
      waiting.get(sid)?.();
    };

    say = (text) => send(`engine${connections}`, text);

    http = createServer(async (request, response) => {
      const sid = new URL(request.url, 'http://localhost').searchParams.get('sid');

      if (!sid) {
        const opened = `engine${++connections}`;
        queues.set(opened, []);
        response.end(`0${JSON.stringify({ sid: opened, upgrades: [], pingInterval: 60_000, pingTimeout: 60_000 })}`);
        return;
      }

      if (request.method === 'POST') {
        let body = '';
        for await (const part of request) body += part;
        heard.push(...body.split('\u001e'));
        response.end('ok');
        if (body.includes('40')) send(sid, refusal ? `44${JSON.stringify(refusal)}` : `40${JSON.stringify({ sid: `socket-${sid}` })}`);
        return;
      }

      if (!queues.get(sid)?.length) await new Promise((resolve) => waiting.set(sid, resolve));
      response.end(queues.get(sid).splice(0).join('\u001e'));
    });

    await new Promise((resolve) => http.listen(port, '127.0.0.1', resolve));
    port = http.address().port;
  };

  const close = async () => {
    const closing = http;
    http = null;
    if (!closing) return;
    const closed = new Promise((resolve) => closing.close(resolve));
    closing.closeAllConnections();
    await closed;
  };

  await listen();
  const socket = io(`http://127.0.0.1:${port}`, { transports: ['polling'], reconnectionDelay: waitMs, reconnectionDelayMax: waitMs });

  t.after(async () => {
    socket.disconnect();
    await close();
  });

  assert.ok(await until(() => socket.connected));

  return {
    socket,
    heard,
    listen,
    close,
    say,
    refuseWith: (answer) => void (refusal = answer),
    connections: () => connections,
    retry: createNetworkRetry(),
  };
}

test('a client that waits for its next attempt connects at once', async (t) => {
  const app = await open(t);
  await app.close();
  assert.ok(await until(() => !app.socket.connected));
  await app.listen();
  assert.equal(app.socket.connected, false);
  app.retry(app.socket);
  assert.ok(await until(() => app.socket.connected, 1_000));
  assert.equal(app.connections(), 2);
});

test('a connection from before the break is replaced without a goodbye, so the user keeps the channel', async (t) => {
  const app = await open(t);
  app.retry(app.socket);
  assert.ok(await until(() => app.connections() === 2 && app.socket.connected));

  assert.deepEqual(
    app.heard.filter((text) => text.startsWith('41')),
    [],
  );
});

test('a network that comes and goes leads to one attempt', async (t) => {
  const app = await open(t);
  app.retry(app.socket);
  assert.ok(await until(() => app.connections() === 2 && app.socket.connected));
  for (let i = 0; i < 3; i++) assert.equal(app.retry(app.socket), false);
  await wait(50);
  assert.equal(app.connections(), 2);
});

test('after an attempt that fails the client goes on by itself', async (t) => {
  const app = await open(t, { waitMs: 50 });
  await app.close();
  assert.ok(await until(() => !app.socket.connected));
  const failed = once(app.socket, 'connect_error');
  app.retry(app.socket);
  await failed;
  await app.listen();
  assert.ok(await until(() => app.socket.connected, 3_000));
});

test('an attempt that comes too early for the network lets the waits begin anew, and a second one too soon after it does not stop them', async (t) => {
  const app = await open(t, { waitMs: 50 });
  const attempts = [];
  app.socket.io.on('reconnect_attempt', (attempt) => void attempts.push(attempt));
  await app.close();

  // Until the network can be used, every attempt fails.
  assert.ok(await until(() => attempts.length > 2));

  attempts.length = 0;
  const failed = once(app.socket, 'connect_error');
  assert.equal(app.retry(app.socket), true);
  await failed;
  assert.equal(app.retry(app.socket), false);
  assert.ok(await until(() => attempts.length > 1, 3_000));
  assert.deepEqual(attempts.slice(0, 2), [1, 2]);
  await app.listen();
  assert.ok(await until(() => app.socket.connected, 3_000));
});

// The desktop App looks for new addresses only while Socket.IO means to connect again.
test('Socket.IO says whether it connects again by itself: after a break it does, after a goodbye of either side it does not', async (t) => {
  const broken = await open(t);
  let isActive = null;
  broken.socket.on('disconnect', () => void (isActive = broken.socket.active));
  await broken.close();
  assert.ok(await until(() => isActive !== null));
  assert.equal(isActive, true);
  broken.socket.disconnect();
  assert.equal(broken.socket.active, false);
  const ended = await open(t);
  isActive = null;
  ended.socket.on('disconnect', () => void (isActive = ended.socket.active));
  ended.say('41');
  assert.ok(await until(() => isActive !== null));
  assert.equal(isActive, false);
});

// Main Service ends the connection of who has logged in on another device. Connected again, this one would push the other out.
test('a connection that the server has ended is not made again when the network returns', async (t) => {
  const app = await open(t, { waitMs: 20 });
  app.say('41');
  assert.ok(await until(() => !app.socket.connected));
  const isTried = app.retry(app.socket);
  await wait(150);
  assert.deepEqual([isTried, app.socket.connected, app.connections()], [false, false, 1]);

  // Nothing was tried, so the next login need not wait until another attempt is allowed.
  app.socket.connect();

  assert.ok(await until(() => app.socket.connected));
  assert.equal(app.retry(app.socket), true);
});

test('who waits after a refusal waits on when the network returns', async (t) => {
  t.mock.method(console, 'error', () => {});
  const app = await open(t, { waitMs: 20 });
  const refusals = [];
  let waiting = 0;

  app.socket.on('connect_error', (e) => {
    const failure = handleConnectError(e, { renewToken: assert.fail, reconnect: assert.fail, reconnectLater: () => void waiting++, openError: assert.fail });
    if (failure.status === 503) refusals.push(failure);
  });

  await app.close();
  assert.ok(await until(() => !app.socket.connected));
  app.refuseWith({ message: 'message:service-unavailable', data: { name: 'ServiceUnavailable', message: 'message:service-unavailable', status: 503 } });
  await app.listen();
  assert.ok(await until(() => refusals.length === 1));
  app.refuseWith(null);
  const count = app.connections();
  const isTried = app.retry(app.socket);
  await wait(150);
  assert.deepEqual([isTried, app.socket.connected, app.connections(), waiting], [false, false, count, 1]);

  // What the timer of the refusal does.
  app.socket.connect();

  assert.ok(await until(() => app.socket.connected));
  assert.equal(app.connections(), count + 1);
});

test('without a login there is nothing to try', () => {
  assert.equal(createNetworkRetry()(null), false);
});

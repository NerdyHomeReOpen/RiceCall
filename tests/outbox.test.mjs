// Every action waits for the answer of Main Service. Until it is there, the same action for the same target is not sent again.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';

const { createOutbox } = await import('@/main/socket/outbox');
const DONE = { ok: true, data: null };
const REFUSED = { ok: false, error: { status: 403, message: 'message:permission-denied' } };
const KICK_A = ['kickUserFromChannel', { userId: 'a', serverId: 's', channelId: 'c' }];
const KICK_B = ['kickUserFromChannel', { userId: 'b', serverId: 's', channelId: 'c' }];
const settle = () => new Promise((resolve) => setImmediate(resolve));

// `sent` is what reached Main Service, each with the function that answers it.
function start(t, { isConnected = true } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, () => {});
  const sent = [];
  const refusals = [];
  const socket = Object.assign(new EventEmitter(), { connected: isConnected });
  const listen = { on: socket.on.bind(socket), once: socket.once.bind(socket), off: socket.off.bind(socket) };
  const fire = socket.emit.bind(socket);

  const connection = {
    ...listen,
    get connected() {
      return socket.connected;
    },
    emit: (event, payload, answer) => void sent.push({ event, payload, answer }),
  };

  const outbox = createOutbox({ getSocket: () => connection, onRefused: (error) => void refusals.push(error.message) });

  return {
    sent,
    refusals,
    send: outbox.send,
    clear: outbox.clear,
    names: () => sent.map(({ event }) => event),
    connect: () => {
      socket.connected = true;
      fire('connect');
    },
    disconnect: () => {
      socket.connected = false;
      fire('disconnect');
    },
    wait: async (ms) => {
      t.mock.timers.tick(ms);
      await settle();
    },
  };
}

test('an action resolves to what Main Service answers', async (t) => {
  const { send, sent, refusals } = start(t);
  const created = send('createServer', { preset: { name: 'Group' } });
  sent[0].answer({ ok: true, data: { serverId: 'new' } });
  assert.deepEqual(await created, { ok: true, data: { serverId: 'new' } });
  const kicked = send(...KICK_A);
  sent[1].answer(REFUSED);
  assert.deepEqual(await kicked, REFUSED);
  assert.deepEqual(refusals, ['message:permission-denied']);
});

test('an action is sent once until it is answered, and both askers hear the answer once', async (t) => {
  const { send, sent, refusals } = start(t);
  const both = [send(...KICK_A), send(...KICK_A)];
  assert.equal(sent.length, 1);
  sent[0].answer(REFUSED);
  assert.deepEqual(await Promise.all(both), [REFUSED, REFUSED]);
  assert.equal(refusals.length, 1);
  void send(...KICK_A);
  assert.equal(sent.length, 2);
});

test('another target and another action do not wait', (t) => {
  const { send, names } = start(t);
  void send(...KICK_A);
  void send(...KICK_B);
  void send('blockUser', { targetId: 'a' });
  assert.deepEqual(names(), ['kickUserFromChannel', 'kickUserFromChannel', 'blockUser']);
});

test('settings that change while they are saved are sent together afterwards, the last value of each', async (t) => {
  const { send, sent } = start(t);
  const edit = (update) => send('editUser', { update });
  const first = edit({ status: 'dnd' });
  const later = [edit({ status: 'idle' }), edit({ signature: 'Hi' }), edit({ status: 'online' })];
  assert.equal(sent.length, 1);
  sent[0].answer(DONE);
  assert.deepEqual(await first, DONE);
  await settle();
  assert.deepEqual(sent[1].payload, { update: { status: 'online', signature: 'Hi' } });
  assert.equal(sent.length, 2);
  sent[1].answer(REFUSED);
  assert.deepEqual(await Promise.all(later), [REFUSED, REFUSED, REFUSED]);
  await settle();
  assert.equal(sent.length, 2);
});

test('only the settings of the same target are put together', async (t) => {
  const { send, sent } = start(t);
  const mute = (userId, change) => void send('muteUserInChannel', { userId, serverId: 's', channelId: 'c', mute: change });
  mute('a', { isTextMuted: true });
  mute('b', { isTextMuted: true });
  mute('a', { isVoiceMuted: true });
  assert.equal(sent.length, 2);
  sent[0].answer(DONE);
  await settle();
  assert.deepEqual(sent[2].payload, { userId: 'a', serverId: 's', channelId: 'c', mute: { isVoiceMuted: true } });
});

test('a list of changes is one action, and a newer one for the same targets follows it', async (t) => {
  const { send, sent } = start(t);
  const order = (...orders) => orders.map((value, index) => ({ serverId: 's', channelId: `c${index}`, update: { order: value } }));
  void send('editChannel', order(0, 1));
  void send('editChannel', order(1, 0));
  assert.equal(sent.length, 1);
  sent[0].answer(DONE);
  await settle();
  assert.deepEqual(sent[1].payload, order(1, 0));
});

test('without a connection an action is not done, also not later, and nobody is told', async (t) => {
  const app = start(t, { isConnected: false });
  const result = await app.send(...KICK_A);
  assert.deepEqual([result.ok, result.error.status], [false, 0]);
  app.connect();
  assert.deepEqual([app.sent, app.refusals], [[], []]);
});

for (const [name, lose] of [
  ['ten seconds without an answer', (app) => app.wait(10_000)],
  ['a connection that is lost', async (app) => app.disconnect()],
]) {
  test(`after ${name} an action did not succeed and can be sent again, and nobody is told`, async (t) => {
    const app = start(t);
    const kicked = app.send(...KICK_A);
    await app.wait(9_999);
    assert.equal(app.sent.length, 1);
    void app.send(...KICK_A);
    assert.equal(app.sent.length, 1);
    await lose(app);
    const result = await kicked;
    assert.deepEqual([result.ok, result.error.status, app.refusals], [false, 0, []]);
    app.connect();
    const again = app.send(...KICK_A);
    assert.equal(app.sent.length, 2);

    // The late answer to the first one is not the answer to the second.
    app.sent[0].answer(DONE);

    app.sent[1].answer(REFUSED);
    assert.deepEqual(await again, REFUSED);
  });
}

const say = (app, content, { channelId = 'c', attachmentIds = [] } = {}) => app.send('sendChannelMessage', { serverId: 's', channelId, preset: { type: 'general', content, attachmentIds } });
const said = (app) => app.sent.map(({ payload }) => payload.preset.content);

// Main Service works on what arrives together at the same time, so the order would be lost there.
test('chat messages to the same place are sent one after the other, also the same one twice', async (t) => {
  const app = start(t);
  const answers = ['a', 'a', 'b'].map((content) => say(app, content));
  assert.deepEqual(said(app), ['a']);
  app.sent[0].answer(REFUSED);
  await settle();
  assert.deepEqual(said(app), ['a', 'a']);
  app.sent[1].answer(DONE);
  await settle();
  assert.deepEqual(said(app), ['a', 'a', 'b']);
  app.sent[2].answer(DONE);
  assert.deepEqual(await Promise.all(answers), [REFUSED, DONE, DONE]);
  void say(app, 'c');
  assert.deepEqual(said(app), ['a', 'a', 'b', 'c']);
});

test('chat messages to another place do not wait, and one without an answer holds up the next for ten seconds only', async (t) => {
  const app = start(t);
  void say(app, 'a');
  void say(app, 'other', { channelId: 'd' });
  void say(app, 'b');
  assert.deepEqual(said(app), ['a', 'other']);
  await app.wait(10_000);
  assert.deepEqual(said(app), ['a', 'other', 'b']);
});

test('chat messages without a connection are kept, and sent in their order once it is back', async (t) => {
  const app = start(t, { isConnected: false });
  const first = say(app, '1');
  void say(app, '2');
  await app.wait(60_000);
  assert.deepEqual(app.sent, []);
  app.connect();
  void say(app, '3');

  for (const content of ['1', '2', '3']) {
    assert.equal(said(app).at(-1), content);
    app.sent.at(-1).answer(DONE);
    await settle();
  }

  assert.deepEqual(await first, DONE);
  assert.equal(app.sent.length, 3);
});

test('a break between two chat messages keeps the second one', async (t) => {
  const app = start(t);
  void say(app, '1');
  void say(app, '2');
  app.disconnect();
  await settle();
  assert.deepEqual(said(app), ['1']);
  app.connect();
  assert.deepEqual(said(app), ['1', '2']);
});

test('a chat message with files does not wait for the connection, since the user is told that it was not sent', async (t) => {
  const app = start(t, { isConnected: false });
  const answer = await say(app, 'a', { attachmentIds: ['file'] });
  assert.deepEqual([answer.ok, answer.error.status, said(app)], [false, 0, []]);
});

test('what is kept is gone after a logout, and does not go out for whoever logs in next', async (t) => {
  const app = start(t, { isConnected: false });
  const kept = ['1', '2'].map((content) => say(app, content));
  app.clear();
  app.connect();
  await settle();

  assert.deepEqual(
    (await Promise.all(kept)).map(({ ok }) => ok),
    [false, false],
  );

  assert.deepEqual(app.sent, []);
  void say(app, 'new');
  assert.deepEqual(said(app), ['new']);
});

test('a broadcast and a shake are not kept', async (t) => {
  const app = start(t, { isConnected: false });
  assert.equal((await app.send('sendActionMessage', { serverId: 's', preset: { type: 'alert', content: 'x' } })).ok, false);
  assert.equal((await app.send('shakeWindow', { targetId: 'a' })).ok, false);
  app.connect();
  assert.deepEqual(app.sent, []);
});

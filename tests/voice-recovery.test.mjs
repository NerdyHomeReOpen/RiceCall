// The voice comes back by itself however long it was gone, as long as the user is in the channel and, for their own voice, on the mic.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ME, openVoice } from './sfu-stubs.mjs';

const RETRY_DELAYS_MS = [2000, 4000, 6000, 6000, 6000, 6000];
const CONNECT_TIMEOUT_MS = 10_000;

// Counts the lines that the App writes from now on.
function countLogs(t) {
  const lines = [];
  for (const level of ['info', 'warn', 'error']) t.mock.method(window.electronLog, level, (...args) => void lines.push(args.join(' ')));
  return lines;
}

async function openWithTimers(t, options) {
  const voice = await openVoice(t, options);
  await voice.enter();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  return { voice, wait: (ms) => voice.run(() => t.mock.timers.tick(ms)) };
}

// How each direction starts, and whether its voice arrives.
const DIRECTIONS = {
  recv: { start: (voice) => voice.speak('ann'), isHeard: (voice) => voice.hears().includes('ann') },
  send: { start: (voice) => voice.takeMic(), isHeard: (voice) => voice.isSendConnected() },
};

for (const [direction, { start, isHeard }] of Object.entries(DIRECTIONS)) {
  const count = (voice) => voice.service.countRequests('createSfuTransport', direction);

  test(`${direction}: a connection whose packets are blocked is set up again until they arrive`, async (t) => {
    const { voice, wait } = await openWithTimers(t);
    await start(voice);
    assert.equal(isHeard(voice), true);
    await voice.blockMedia();

    for (const [index, delay] of RETRY_DELAYS_MS.entries()) {
      const before = count(voice);
      if (index > 0) await wait(CONNECT_TIMEOUT_MS);
      await wait(delay - 1);
      assert.equal(count(voice), before);
      await wait(1);
      assert.equal(count(voice), before + 1);
      assert.equal(isHeard(voice), false);
    }

    await voice.restoreMedia();
    await wait(CONNECT_TIMEOUT_MS);
    await wait(RETRY_DELAYS_MS.at(-1));
    assert.equal(isHeard(voice), true);

    // Nothing goes on once it is back, and the next break is tried quickly again.
    const after = count(voice);

    await wait(60_000);
    assert.equal(count(voice), after);
    await voice.breakTransport(direction, 'failed');
    await wait(RETRY_DELAYS_MS[0]);
    assert.equal(count(voice), after + 1);
  });

  test(`${direction}: a connection that comes back by itself is kept`, async (t) => {
    const { voice, wait } = await openWithTimers(t);
    await start(voice);
    await voice.blockMedia();
    for (const ms of [RETRY_DELAYS_MS[0], CONNECT_TIMEOUT_MS, RETRY_DELAYS_MS[1] - 1]) await wait(ms);
    const before = count(voice);
    await voice.restoreMedia({ isNoticed: true });
    await wait(60_000);
    assert.equal(count(voice), before);
    assert.equal(isHeard(voice), true);
  });

  test(`${direction}: a connection that is refused is asked for again until it is given`, async (t) => {
    const { voice, wait } = await openWithTimers(t);
    await start(voice);
    voice.service.failing = 'createSfuTransport';
    await voice.breakTransport(direction, 'failed');

    for (const delay of RETRY_DELAYS_MS) {
      const before = count(voice);
      await wait(delay);
      assert.equal(count(voice), before + 1);
    }

    voice.service.failing = null;
    await wait(RETRY_DELAYS_MS.at(-1));
    assert.equal(isHeard(voice), true);
  });

  test(`${direction}: two signs of the same break lead to one try`, async (t) => {
    const { voice, wait } = await openWithTimers(t);
    await start(voice);
    const before = count(voice);
    await voice.breakTransport(direction, 'disconnected');
    await wait(RETRY_DELAYS_MS[0] / 2);
    await voice.breakTransport(direction, 'failed');
    await wait(RETRY_DELAYS_MS[0] / 2);
    assert.equal(count(voice), before + 1);
    await wait(60_000);
    assert.equal(count(voice), before + 1);
  });

  test(`${direction}: while Main Service cannot be reached nothing is asked and nothing is written`, async (t) => {
    const { voice, wait } = await openWithTimers(t);
    await start(voice);
    await voice.blockMedia();
    await voice.loseConnection();
    const { length } = voice.service.requests;
    const lines = countLogs(t);
    for (let i = 0; i < 20; i++) await wait(RETRY_DELAYS_MS.at(-1));
    assert.deepEqual([voice.service.requests.length, lines], [length, []]);
    await voice.restoreMedia();
    await voice.reconnect();
    assert.equal(isHeard(voice), true);
  });

  // In the long run at most one line for each wait of six seconds.
  for (const [name, fail] of Object.entries({
    'is refused': (voice) => void (voice.service.failing = 'createSfuTransport'),
    'does not get through': (voice) => voice.blockMedia(),
  })) {
    test(`${direction}: a connection that ${name} for ten minutes writes little`, async (t) => {
      const { voice, wait } = await openWithTimers(t);
      await start(voice);
      await fail(voice);
      await voice.breakTransport(direction, 'failed');
      await wait(2000);
      for (let i = 0; i < 60; i++) await wait(1000);
      const lines = countLogs(t);
      const before = count(voice);
      for (let i = 0; i < 600; i++) await wait(1000);
      assert.ok(count(voice) - before >= 600 / 16 - 1, `${count(voice) - before} tries`);
      assert.ok(lines.length <= 100, `${lines.length} lines: ${[...new Set(lines)].slice(0, 5).join(' | ')}`);
    });
  }
}

test('a voice that Main Service refuses on a good connection is not asked for faster and faster', async (t) => {
  const { voice, wait } = await openWithTimers(t);
  voice.service.failing = 'createSfuProducer';
  await voice.takeMic();

  for (const delay of RETRY_DELAYS_MS) {
    const before = voice.service.countRequests('createSfuProducer');
    await wait(delay - 1);
    assert.equal(voice.service.countRequests('createSfuProducer'), before);
    await wait(1);
    assert.equal(voice.service.countRequests('createSfuProducer'), before + 1);
  }
});

test('somebody who is already speaking is heard when the first connection of a channel was refused', async (t) => {
  const voice = await openVoice(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  voice.service.failing = 'createSfuTransport';
  await voice.enter();
  await voice.speak('ann');
  voice.service.failing = null;
  await voice.run(() => t.mock.timers.tick(RETRY_DELAYS_MS[0]));
  assert.deepEqual(voice.hears(), ['ann']);
});

test('somebody who begins to speak while the connection is made is heard, unless they stop again', async (t) => {
  const voice = await openVoice(t);
  const release = voice.service.hold('createSfuTransport');
  await voice.enter();
  await voice.speak('ann');
  await voice.speak('ben');
  await voice.stopSpeaking('ben');
  assert.deepEqual(voice.hears(), []);
  await release();
  assert.deepEqual(voice.hears(), ['ann']);
  assert.equal(voice.service.countRequests('createSfuConsumer'), 1);
});

test('somebody who spoke in the channel before is not asked for in the next one', async (t) => {
  const voice = await openVoice(t);
  const release = voice.service.hold('createSfuTransport');
  await voice.enter();
  await voice.speak('ann');
  await voice.enter('channel-2');
  await release();
  assert.equal(voice.service.countRequests('createSfuConsumer'), 0);
  assert.equal(voice.openTransports().length, 1);
});

// The listener hears the others all the time, so nothing but the one voice may be asked for again.
test('the voice of one speaker that could not be had is asked for until it is there, without the others', async (t) => {
  const { voice, wait } = await openWithTimers(t);
  await voice.speak('ann');
  voice.service.failing = 'createSfuConsumer';
  await voice.speak('ben');

  for (const delay of RETRY_DELAYS_MS) {
    const before = voice.service.countRequests('createSfuConsumer');
    await wait(delay - 1);
    assert.equal(voice.service.countRequests('createSfuConsumer'), before);
    await wait(1);
    assert.equal(voice.service.countRequests('createSfuConsumer'), before + 1);
    assert.deepEqual(voice.hears(), ['ann']);
  }

  voice.service.failing = null;
  await wait(RETRY_DELAYS_MS.at(-1));
  assert.deepEqual(voice.hears(), ['ann', 'ben']);
  assert.equal(voice.service.countRequests('createSfuTransport', 'recv'), 1);
  const { length } = voice.service.requests;
  await wait(60_000);
  assert.equal(voice.service.requests.length, length);
});

test('a speaker of the first list is asked for again too', async (t) => {
  const { voice, wait } = await openWithTimers(t);
  await voice.speak('ann');
  voice.service.failing = 'createSfuConsumer';
  await voice.breakTransport('recv', 'failed');
  await wait(RETRY_DELAYS_MS[0]);
  assert.deepEqual(voice.hears(), []);
  voice.service.failing = null;
  await wait(RETRY_DELAYS_MS[0]);
  assert.deepEqual(voice.hears(), ['ann']);
  assert.equal(voice.service.countRequests('createSfuTransport', 'recv'), 2);
});

for (const [name, end] of Object.entries({
  'they stop speaking': (voice) => voice.stopSpeaking('ben'),
  'the user leaves': (voice) => voice.leave(),
})) {
  test(`the voice of a speaker is not asked for again once ${name}`, async (t) => {
    const { voice, wait } = await openWithTimers(t);
    voice.service.failing = 'createSfuConsumer';
    await voice.speak('ben');
    await end(voice);
    const { length } = voice.service.requests;
    await wait(60_000);
    assert.equal(voice.service.requests.length, length);
  });
}

test('the voice of a user who changes the channel twice at once is set up only in the last one', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.takeMic();
  const release = voice.service.hold('createSfuTransport');
  await voice.enter('channel-2');
  await voice.enter('channel-3');
  const { length } = voice.service.requests;
  await release();
  const later = voice.service.requests.slice(length);
  assert.deepEqual([...new Set(later.filter(({ event }) => event === 'createSfuTransport').map(({ channelId }) => channelId))], ['channel-3']);
  assert.equal(voice.service.getProducerIds(ME).length, 1);
  assert.equal(voice.service.countRequests('createSfuTransport', 'send'), 2);
});

const ENDS = {
  'leaves the channel': (voice) => voice.leave(),
  'goes to another channel': (voice) => voice.enter('channel-2'),
  'closes the page': (voice) => voice.close(),
};

for (const [name, end] of Object.entries(ENDS)) {
  for (const [when, prepare] of Object.entries({
    'a retry waits': (voice) => voice.blockMedia(),
    'a connection is being made': async (voice, wait) => {
      await voice.blockMedia();
      await wait(RETRY_DELAYS_MS[0]);
    },
  })) {
    test(`nothing of the old voice is left when the user ${name} while ${when}`, async (t) => {
      const { voice, wait } = await openWithTimers(t);
      await voice.speak('ann');
      await voice.takeMic();
      await prepare(voice, wait);
      await voice.restoreMedia();
      await voice.releaseMic();
      await end(voice);
      const { length } = voice.service.requests;
      await wait(60_000);
      assert.equal(voice.service.requests.length, length);
      assert.equal(voice.openTransports().length, name.startsWith('goes') ? 1 : 0);
      assert.deepEqual(voice.openConsumers(), []);
      assert.deepEqual(voice.service.getProducerIds(ME), []);
    });
  }
}

// The diagnosis of the connection asks for it.
test('the address of the voice server is known while the user is in a channel, also when nobody speaks and the connection is broken', async (t) => {
  const voice = await openVoice(t);
  assert.equal(voice.sfuAddress(), null);
  await voice.enter();
  assert.deepEqual(voice.sfuAddress(), { ip: '203.0.113.7', port: 40000 });
  await voice.breakTransport('recv');
  assert.deepEqual(voice.sfuAddress(), { ip: '203.0.113.7', port: 40000 });
  await voice.leave();
  assert.equal(voice.sfuAddress(), null);
});

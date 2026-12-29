import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CHANNEL, ME, openVoice } from './sfu-stubs.mjs';

const RETRY_DELAYS_MS = [2000, 4000, 6000, 6000, 6000];

for (const [name, isAnswerLate] of [
  ['before', true],
  ['after', false],
]) {
  test(`a user who starts the App on the mic is heard when the channel loads ${name} the answer to an early try`, async (t) => {
    const voice = await openVoice(t);
    await voice.enter();
    const release = isAnswerLate ? voice.service.hold('createSfuTransport') : null;
    await voice.takeMic('');
    await voice.takeMic(CHANNEL);
    await release?.();
    assert.equal(voice.service.getProducerIds(ME).length, 1);
    assert.equal(voice.isMicTaken(), true);
  });
}

test('the mic asks for nothing before the channel is loaded', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.takeMic('');
  assert.equal(voice.service.countRequests('createSfuTransport', 'send'), 0);
  assert.equal(voice.isMicTaken(), false);
});

for (const step of ['createSfuTransport', 'createSfuProducer']) {
  test(`a mic that could not be connected is tried again until it is: ${step}`, async (t) => {
    const voice = await openVoice(t);
    await voice.enter();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    voice.service.failing = step;
    await voice.takeMic();

    for (const delay of RETRY_DELAYS_MS) {
      const count = voice.service.countRequests(step);
      await voice.run(() => t.mock.timers.tick(delay - 1));
      assert.equal(voice.service.countRequests(step), count);
      await voice.run(() => t.mock.timers.tick(1));
      assert.equal(voice.service.countRequests(step), count + 1);
      assert.equal(voice.isMicTaken(), false);
    }

    voice.service.failing = null;
    await voice.run(() => t.mock.timers.tick(RETRY_DELAYS_MS.at(-1)));
    assert.equal(voice.isMicTaken(), true);
    assert.equal(voice.service.getProducerIds(ME).length, 1);
  });
}

test('a mic that could not be connected is tried at once after a reconnect', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.loseConnection();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await voice.takeMic();
  assert.equal(voice.isMicTaken(), false);
  await voice.reconnect();
  assert.equal(voice.isMicTaken(), true);
  const { length } = voice.service.requests;
  await voice.run(() => t.mock.timers.tick(60_000));
  assert.equal(voice.service.requests.length, length);
});

test('a mic whose voice was refused is set up again by the next reconnect', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  voice.service.failing = 'createSfuProducer';
  await voice.takeMic();
  await voice.loseConnection();
  voice.service.failing = null;
  await voice.reconnect({ hasProducers: false });
  assert.equal(voice.isMicTaken(), true);
  assert.equal(voice.service.getProducerIds(ME).length, 1);
});

test('a broken connection that could not be set up again is tried until it is', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.takeMic();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  voice.service.failing = 'createSfuTransport';
  await voice.breakTransport('send');
  for (const delay of RETRY_DELAYS_MS) await voice.run(() => t.mock.timers.tick(delay));
  assert.deepEqual(voice.service.getProducerIds(ME), []);
  voice.service.failing = null;
  await voice.run(() => t.mock.timers.tick(RETRY_DELAYS_MS.at(-1)));
  assert.equal(voice.service.getProducerIds(ME).length, 1);
});

for (const isRefused of [false, true]) {
  test(`a mic that is left before it is connected stays silent${isRefused ? ', also when the connection is refused' : ''}`, async (t) => {
    const voice = await openVoice(t);
    await voice.enter();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    if (isRefused) voice.service.failing = 'createSfuTransport';
    const release = voice.service.hold('createSfuTransport');
    await voice.takeMic();
    await voice.releaseMic();
    await release();
    voice.service.failing = null;
    await voice.run(() => t.mock.timers.tick(60_000));
    assert.equal(voice.isMicTaken(), false);
    assert.deepEqual(voice.service.getProducerIds(ME), []);
  });
}

test('a mic that is left before the sound of the browser is ready asks for nothing', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  const release = voice.holdAudioContext();
  await voice.takeMic();
  await voice.releaseMic();
  await release();
  assert.equal(voice.service.countRequests('createSfuTransport', 'send'), 0);
  assert.equal(voice.isMicTaken(), false);
});

test('a reconnect after the mic was left does not take it again', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.takeMic();
  await voice.releaseMic();
  await voice.loseConnection();
  await voice.reconnect();
  assert.equal(voice.isMicTaken(), false);
  assert.deepEqual(voice.service.getProducerIds(ME), []);
});

test('the microphone goes on while its connection is set up again', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.takeMic();
  await voice.breakTransport('send', 'connecting');
  await voice.loseConnection();
  await voice.reconnect();
  assert.equal(voice.service.countRequests('createSfuTransport', 'send'), 2);
  assert.equal(voice.countMicrophoneStarts(), 1);
});

test('a connection that breaks while the voice is refused is tried again only once at a time', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  voice.service.failing = 'createSfuProducer';
  const release = voice.service.hold('createSfuProducer');
  await voice.takeMic();
  await voice.breakTransport('send');
  await release();
  assert.deepEqual(voice.openTransports(), ['recv-1']);
  await voice.run(() => t.mock.timers.tick(RETRY_DELAYS_MS[0]));
  assert.equal(voice.service.countRequests('createSfuTransport', 'send'), 2);
});

for (const [name, end] of [
  ['the mic', (voice) => voice.releaseMic()],
  ['the channel', (voice) => voice.leave()],
]) {
  test(`leaving ${name} ends the tries`, async (t) => {
    const voice = await openVoice(t);
    await voice.enter();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    voice.service.failing = 'createSfuTransport';
    await voice.takeMic();
    await end(voice);
    voice.service.failing = null;
    const { length } = voice.service.requests;
    await voice.run(() => t.mock.timers.tick(60_000));
    assert.equal(voice.service.requests.length, length);
    assert.equal(voice.isMicTaken(), false);
  });
}

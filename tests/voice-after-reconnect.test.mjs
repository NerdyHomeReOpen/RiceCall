import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ME, openVoice } from './sfu-stubs.mjs';

const RETRY_DELAY_MS = 2000;

test('a short break does not touch the voice of somebody who speaks alone', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.takeMic();
  const [producerId] = voice.service.getProducerIds(ME);
  await voice.loseConnection();
  await voice.reconnect();
  assert.deepEqual(voice.service.getProducerIds(ME), [producerId]);
  assert.equal(voice.service.countRequests('createSfuTransport', 'send'), 1);
});

test('a short break touches neither direction while others speak too', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.takeMic();
  const { length } = voice.service.requests;
  await voice.loseConnection();
  await voice.reconnect();
  assert.equal(voice.service.requests.length, length);
  assert.deepEqual(voice.hears(), ['ann']);
});

test('somebody who took the mic during the break is heard after it', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.loseConnection();
  await voice.speak('ben');
  await voice.reconnect();
  assert.deepEqual(voice.hears(), ['ann', 'ben']);
  assert.equal(voice.service.countRequests('createSfuTransport', 'recv'), 1);
});

test('somebody who left the mic during the break is no longer kept', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  const ann = await voice.speak('ann');
  await voice.speak('ben');
  await voice.loseConnection();
  await voice.stopSpeaking('ben');
  await voice.reconnect();
  assert.deepEqual(voice.openConsumers(), [ann]);
});

test('somebody who left the mic and took it again during the break is heard', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.loseConnection();
  await voice.stopSpeaking('ann');
  const ann = await voice.speak('ann');
  await voice.reconnect();
  assert.deepEqual(voice.hears(), ['ann']);
  assert.deepEqual(voice.openConsumers(), [ann]);
});

test('the own voice in the list of speakers is not played', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  const ann = await voice.speak('ann');
  await voice.takeMic();
  await voice.loseConnection();
  await voice.reconnect();
  assert.deepEqual(voice.openConsumers(), [ann]);
});

test('a speaker who is in the list and announced once more is played once', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.loseConnection();
  const ben = await voice.speak('ben');
  const release = voice.service.hold('createSfuConsumer');
  await voice.reconnect();
  const announceBen = () => voice.run(() => voice.service.emit('sfuProducerAdd', { producerId: ben, userId: 'ben', channelId: voice.service.channelId }));
  await announceBen();
  await release();
  await announceBen();
  assert.equal(voice.service.countRequests('createSfuConsumer'), 2);
  assert.deepEqual(voice.hears(), ['ann', 'ben']);
});

test('a speaker whose sound could not be asked for before the break is heard after it', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  voice.service.failing = 'createSfuConsumer';
  await voice.speak('ben');
  await voice.loseConnection();
  voice.service.failing = null;
  await voice.reconnect();
  assert.deepEqual(voice.hears(), ['ann', 'ben']);
});

test('a speaker who leaves while the sound is being set up is not kept', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  const ann = await voice.speak('ann');
  const transport = voice.transports.at(-1);
  const consume = transport.consume.bind(transport);
  let finish;

  transport.consume = async (options) => {
    await new Promise((resolve) => (finish = resolve));
    return await consume(options);
  };

  await voice.speak('ben');
  await voice.stopSpeaking('ben');
  await voice.run(() => finish());
  assert.deepEqual(voice.openConsumers(), [ann]);
});

test('a receiving connection that is broken after the break is set up again at once', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await voice.loseConnection();
  await voice.breakTransport('recv');
  await voice.reconnect();
  assert.deepEqual(voice.hears(), ['ann']);
  assert.equal(voice.service.countRequests('createSfuTransport', 'recv'), 2);
});

test('the own connection is set up again when it is broken or Main Service does not know its voice', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.takeMic();
  await voice.loseConnection();
  await voice.breakTransport('send', 'connecting');
  await voice.reconnect();
  assert.equal(voice.service.countRequests('createSfuTransport', 'send'), 2);
  await voice.loseConnection();
  await voice.run(() => voice.service.producers.clear());
  await voice.reconnect();
  assert.equal(voice.service.countRequests('createSfuTransport', 'send'), 3);
  assert.equal(voice.service.getProducerIds(ME).length, 1);
});

test('without the list of speakers the receiving side is set up again and a good own connection stays', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.takeMic();
  await voice.loseConnection();
  await voice.speak('ben');
  await voice.reconnect({ hasProducers: false });
  assert.deepEqual(voice.hears(), ['ann', 'ben']);
  assert.equal(voice.service.countRequests('createSfuTransport', 'recv'), 2);
  assert.equal(voice.service.countRequests('createSfuTransport', 'send'), 1);
});

test('a listener who has left the mic gets a broken connection back', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.takeMic();
  await voice.releaseMic();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await voice.breakTransport('recv');
  await voice.run(() => t.mock.timers.tick(RETRY_DELAY_MS));
  assert.equal(voice.service.countRequests('createSfuTransport', 'recv'), 2);
  assert.deepEqual(voice.hears(), ['ann']);
});

test('leaving the channel ends the retries of both directions', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.takeMic();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await voice.breakTransport('recv');
  await voice.breakTransport('send');
  await voice.leave();
  const { length } = voice.service.requests;
  await voice.run(() => t.mock.timers.tick(RETRY_DELAY_MS * 10));
  assert.equal(voice.service.requests.length, length);
  assert.deepEqual(voice.openTransports(), []);
});

test('a mic that is left while its connection breaks does not come back', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.takeMic();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let readStats;
  voice.transports.at(-1).getStats = () => new Promise((resolve) => (readStats = () => resolve(new Map())));
  await voice.run(() => void voice.transports.at(-1).changeState('disconnected'));
  await voice.releaseMic();
  await voice.run(() => readStats());
  await voice.run(() => t.mock.timers.tick(RETRY_DELAY_MS));
  assert.deepEqual(voice.service.getProducerIds(ME), []);
});

test('after a restart of Main Service the next speakers are heard over one new connection', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.restartService();
  await voice.reconnect();
  await voice.run(() => ['ann', 'ben'].forEach((userId) => voice.service.addProducer(userId)));
  assert.deepEqual(voice.hears(), ['ann', 'ben']);
  assert.equal(voice.service.countRequests('createSfuTransport', 'recv'), 2);
});

test('after a restart of Main Service everybody who already speaks again is heard', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.restartService();
  await voice.speak('ann');
  await voice.speak('ben');
  await voice.reconnect();
  assert.deepEqual(voice.hears(), ['ann', 'ben']);
  assert.equal(voice.service.countRequests('createSfuTransport', 'recv'), 2);
});

test('after a restart of Main Service somebody who is still on the mic is heard again', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.takeMic();
  await voice.restartService();
  await voice.reconnect();
  assert.equal(voice.service.getProducerIds(ME).length, 1);
});

// The queue is empty after the restart, so the mic is left while its connection is being set up again.
test('a mic that is left while its connection is set up again stays silent', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.takeMic();
  await voice.restartService();
  const release = voice.service.hold('createSfuTransport');
  await voice.reconnect();
  await voice.releaseMic();
  await release();
  assert.equal(voice.isMicTaken(), false);
  assert.deepEqual(voice.service.getProducerIds(ME), []);
  assert.equal(voice.openTransports().length, 1);
});

test('a speaker who leaves at once does not interrupt the others', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  const ann = await voice.speak('ann');
  const release = voice.service.hold('createSfuConsumer');

  await voice.run(() => {
    const ben = voice.service.addProducer('ben');
    voice.service.removeProducer(ben);
  });

  await release();
  await voice.speak('cid');

  await voice.run(() => {
    voice.service.isOnline = false;
    const dan = voice.service.addProducer('dan');
    voice.service.isOnline = true;
    voice.service.producers.delete(dan);
    voice.service.emit('sfuProducerAdd', { producerId: dan, userId: 'dan', channelId: voice.service.channelId });
    voice.service.emit('sfuProducerRemove', { producerId: dan, userId: 'dan' });
  });

  assert.deepEqual(voice.hears(), ['ann', 'cid']);
  assert.equal(voice.openConsumers()[0], ann);
  assert.equal(voice.openConsumers().length, 2);
  assert.equal(voice.service.countRequests('createSfuTransport', 'recv'), 1);
});

test('a break so long that the user is out of the channel ends the voice of both directions', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.takeMic();
  await voice.loseConnection();
  await voice.reconnectOutsideChannel();
  assert.deepEqual(voice.openTransports(), []);
  assert.deepEqual(voice.openConsumers(), []);
  await voice.releaseMic();
  assert.equal(voice.isMicTaken(), false);
  await voice.enter();
  await voice.speak('ben');
  assert.deepEqual(voice.hears(), ['ben']);
});

test('a user who was moved to another channel during the break starts there with a new connection', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.loseConnection();
  await voice.reconnectInChannel('channel-2');
  assert.deepEqual(voice.openTransports(), [...voice.service.transports.keys()]);
  await voice.speak('ben');
  assert.deepEqual(voice.hears(), ['ben']);
});

test('a channel that is left while its connection is set up leaves nothing open', async (t) => {
  const voice = await openVoice(t);
  const release = voice.service.hold('createSfuTransport');
  await voice.enter();
  await voice.leave();
  await release();
  assert.deepEqual(voice.openTransports(), []);
});

test('another channel starts with new connections', async (t) => {
  const voice = await openVoice(t);
  await voice.enter();
  await voice.speak('ann');
  await voice.enter('channel-2');
  await voice.speak('ben');
  assert.deepEqual(voice.hears(), ['ben']);
  assert.equal(voice.openTransports().length, 1);
});

// Somebody whom the user has muted is not heard, however often the sound is set up again, and is heard as soon as the user takes it back.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CHANNEL, openVoice } from './sfu-stubs.mjs';

// What sets up the sound of ann once more, from Main Service or from the App itself.
const CHANGES = {
  'nothing happens': async () => {},
  'they leave the mic and take it again': async (voice) => {
    await voice.stopSpeaking('ann');
    await voice.speak('ann');
  },
  'they do so while the connection is lost': async (voice) => {
    await voice.loseConnection();
    await voice.stopSpeaking('ann');
    await voice.speak('ann');
    await voice.reconnect();
  },
  'the own connection breaks and comes back': async (voice) => {
    await voice.loseConnection();
    await voice.breakTransport('recv');
    await voice.reconnect();
  },
  'the user goes to another channel and back': async (voice) => {
    await voice.enter('channel-2');
    await voice.enter(CHANNEL);
    await voice.speak('ann');
    await voice.speak('ben');
  },
};

for (const [name, change] of Object.entries(CHANGES)) {
  test(`muted, and then ${name}`, async (t) => {
    const voice = await openVoice(t);
    await voice.enter();
    await voice.speak('ann');
    await voice.speak('ben');
    await voice.muteUser('ann');
    assert.deepEqual(voice.hears(), ['ben']);
    await change(voice);
    assert.deepEqual(voice.hears(), ['ben']);
    await voice.unmuteUser('ann');
    assert.deepEqual(voice.hears(), ['ann', 'ben']);

    // It works more than once.
    await voice.muteUser('ann');

    assert.deepEqual(voice.hears(), ['ben']);
    await voice.unmuteUser('ann');
    assert.deepEqual(voice.hears(), ['ann', 'ben']);
  });
}

test('somebody muted in an earlier run of the App is heard once they are no longer muted', async (t) => {
  const voice = await openVoice(t, { mutedById: { ann: true } });
  await voice.enter();
  await voice.speak('ann');
  assert.deepEqual(voice.hears(), []);
  await voice.unmuteUser('ann');
  assert.deepEqual(voice.hears(), ['ann']);
});

for (const [name, isMuted] of [
  ['muted', true],
  ['no longer muted', false],
]) {
  test(`somebody who is ${name} while their sound is being set up`, async (t) => {
    const voice = await openVoice(t, { mutedById: { ann: !isMuted } });
    await voice.enter();
    const release = voice.service.hold('createSfuConsumer');
    await voice.speak('ann');
    await (isMuted ? voice.muteUser('ann') : voice.unmuteUser('ann'));
    await release();
    assert.deepEqual(voice.hears(), isMuted ? [] : ['ann']);
  });
}

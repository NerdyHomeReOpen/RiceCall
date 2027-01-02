// The microphone, the output device, mixing and recording, with a microphone and a choice of the system that a test answers for.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { emitToApp, openApp, sound } from './web-rtc-stubs.mjs';

const { clearChannelMessages, setCurrentChannel, setWebRTC, store } = await import('@/store');
const { getDefaultChannel } = await import('@/utils/default');
const state = () => store.getState().webrtc;

function createStream(name) {
  const track = { enabled: true, isStopped: false, stop: () => void (track.isStopped = true) };
  return { name, track, getTracks: () => [track], getAudioTracks: () => [track], getVideoTracks: () => [] };
}

// Every request for the microphone or the sound of the system waits until the test answers it.
async function open(t, settings = {}) {
  const requests = { mic: [], mix: [] };
  const dialogs = [];
  const loopback = [];

  const wait = (list) => () =>
    new Promise((resolve, reject) => {
      const stream = createStream(`${list.length + 1}`);
      list.push({ stream, give: () => act(async () => resolve(stream)), refuse: () => act(async () => reject(new Error('Permission denied'))) });
    });

  const { mediaDevices } = navigator;
  let devices = [];
  const hearChange = new Set();

  Object.assign(navigator, {
    mediaDevices: {
      // The browser says which device it is asked for, and has none that is not there.
      getUserMedia: (constraints) => {
        const request = wait(requests.mic)();
        requests.mic.at(-1).deviceId = constraints.audio.deviceId?.exact ?? '';
        return request;
      },
      getDisplayMedia: wait(requests.mix),
      enumerateDevices: async () => devices.map(([kind, deviceId, label]) => ({ kind, deviceId, label })),
      addEventListener: (_, listener) => void hearChange.add(listener),
      removeEventListener: (_, listener) => void hearChange.delete(listener),
    },
  });

  const own = {
    openPopup: (type, id, data) => void dialogs.push(data.message),
    enableLoopbackAudio: async () => void loopback.push('on'),
    disableLoopbackAudio: async () => void loopback.push('off'),
    saveRecord: async () => true,
    ...settings,
  };

  Object.assign(window.ipcRenderer, own);
  Object.values(sound).forEach((list) => Array.isArray(list) && (list.length = 0));
  sound.samples = 128;
  const app = await openApp(t, {});

  t.after(() => {
    Object.assign(navigator, { mediaDevices });
    Object.assign(window.ipcRenderer, Object.fromEntries(Object.keys(own).map((name) => [name, undefined])));
  });

  const run = (name, ...args) => act(async () => void app.webRTC[name](...args));
  const nodeOf = (stream) => sound.nodes.find(({ source }) => source === stream);

  return {
    requests,
    dialogs,
    loopback,
    run,
    tell: (event, ...args) => act(async () => emitToApp(event, ...args)),
    // What is plugged in now.
    plug: (...present) =>
      act(async () => {
        devices = present;
        hearChange.forEach((listener) => listener());
        await new Promise((resolve) => setImmediate(resolve));
      }),
    // What the audio thread says some 60 times a second.
    tick: () => act(async () => sound.worklets.find(({ name }) => name === 'clock-processor').port.onmessage({ data: null })),
    // Whether the sound of a stream arrives at a node, over any others in between.
    isHeardAt: (stream, target) => {
      const reaches = (node) => node === target || [...(node?.targets ?? [])].some(reaches);
      return !!target && reaches(nodeOf(stream));
    },
  };
}

test('a microphone that comes after the mic was left is closed again', async (t) => {
  const app = await open(t);
  await app.run('startSpeaking');
  await app.run('stopSpeaking');
  await app.requests.mic[0].give();
  assert.equal(app.requests.mic[0].stream.track.isStopped, true);
  sound.samples = 255;
  await app.tick();
  assert.deepEqual([state().isMicTaken, state().speakingById.user], [false, undefined]);
});

test('of two devices chosen one after the other only the last one stays open', async (t) => {
  const app = await open(t);
  await app.run('startSpeaking');
  await app.tell('input-audio-device', 'headset');
  await app.requests.mic[1].give();
  await app.requests.mic[0].give();

  assert.deepEqual(
    app.requests.mic.map(({ stream }) => stream.track.isStopped),
    [true, false],
  );
});

test('a microphone that cannot be had is said, until one can be had', async (t) => {
  const app = await open(t);
  await app.run('startSpeaking');
  assert.equal(state().isMicAvailable, true);
  await app.requests.mic[0].refuse();
  assert.deepEqual([app.dialogs, state().isMicAvailable, state().isMicTaken], [['message:microphone-unavailable'], false, true]);
  await app.tell('input-audio-device', 'headset');
  await app.requests.mic[1].give();
  assert.deepEqual([app.dialogs.length, state().isMicAvailable], [1, true]);
});

test('a microphone whose sound cannot be used is closed and said', async (t) => {
  const app = await open(t);

  t.mock.method(AudioContext.prototype, 'createMediaStreamSource', () => {
    throw new Error('no sound');
  });

  await app.run('startSpeaking');
  await app.requests.mic[0].give();
  assert.deepEqual([app.requests.mic[0].stream.track.isStopped, app.dialogs, state().isMicAvailable], [true, ['message:microphone-unavailable'], false]);
});

test('nothing is said about a microphone that is no longer wanted', async (t) => {
  const app = await open(t);
  await app.run('startSpeaking');
  await app.run('stopSpeaking');
  await app.requests.mic[0].refuse();
  assert.deepEqual([app.dialogs, state().isMicAvailable], [[], true]);
});

test('the microphone in use stays when another one cannot be had', async (t) => {
  const app = await open(t);
  await app.run('startSpeaking');
  await app.requests.mic[0].give();
  await app.tell('input-audio-device', 'headset');
  await app.requests.mic[1].refuse();
  assert.deepEqual([app.requests.mic[0].stream.track.isStopped, state().isMicAvailable], [false, true]);
});

// The browser stops drawing a page in the background, and with it everything that waits for the next picture.
test('speaking is noticed without the page being drawn', async (t) => {
  t.mock.method(globalThis, 'requestAnimationFrame', () => assert.fail('waits for the next picture'));
  const app = await open(t);
  await app.run('startSpeaking');
  await app.requests.mic[0].give();
  sound.samples = 255;
  await app.tick();
  assert.equal(state().speakingById.user, true);
  sound.samples = 128;
  await app.tick();
  assert.equal(state().speakingById.user, undefined);
});

const voicePlayer = () => sound.players.find(({ source }) => source === 'voice');

test('the voices go to the saved output device from the start, and to another one that is chosen', async (t) => {
  const app = await open(t, { getOutputAudioDevice: () => 'speakers' });
  assert.equal(voicePlayer().deviceId, 'speakers');
  await app.tell('output-audio-device', 'headset');
  assert.equal(voicePlayer().deviceId, 'headset');
});

test('a browser that cannot choose the output device still plays every sound and opens the mic with the key', async (t) => {
  const app = await open(t, { getSpeakingMode: () => 'key', getIsStartSpeakingSoundEnabled: () => true });
  const { Audio } = globalThis;

  globalThis.Audio = class extends Audio {
    setSinkId = undefined;
  };

  t.after(() => (globalThis.Audio = Audio));
  await app.run('startSpeaking');
  await app.requests.mic[0].give();
  await app.run('pressSpeakKey');
  assert.equal(app.requests.mic[0].stream.track.enabled, true);
  assert.ok(sound.players.some(({ source }) => source === '/sounds/MicKeyDown.mp3'));
});

test('a choice of the system sound that is cancelled ends the mixing', async (t) => {
  const app = await open(t);
  store.dispatch(setWebRTC({ isMicTaken: true }));
  await app.run('toggleMixMode');
  assert.equal(state().isMixModeActive, true);
  await app.requests.mix[0].refuse();
  assert.deepEqual([state().isMixModeActive, app.loopback], [false, ['on', 'off']]);
});

test('the system sound chosen after the mixing was turned off is not sent', async (t) => {
  const app = await open(t);
  store.dispatch(setWebRTC({ isMicTaken: true }));
  await app.run('toggleMixMode');
  await app.run('toggleMixMode');
  await app.requests.mix[0].give();
  assert.deepEqual([state().isMixModeActive, app.requests.mix[0].stream.track.isStopped], [false, true]);
});

test('a choice from before does not end the mixing that was started since', async (t) => {
  const app = await open(t);
  store.dispatch(setWebRTC({ isMicTaken: true }));
  await app.run('toggleMixMode');
  await app.run('toggleMixMode');
  await app.run('toggleMixMode');
  await app.requests.mix[0].refuse();
  await app.requests.mix[1].give();
  assert.deepEqual([state().isMixModeActive, app.requests.mix[1].stream.track.isStopped], [true, false]);
});

test('the own voice is in a recording that began before the mic was taken, also with another device', async (t) => {
  const app = await open(t);
  await app.run('toggleRecording');
  const recorder = sound.worklets.find(({ name }) => name === 'recorder-processor');
  await app.run('startSpeaking');
  await app.requests.mic[0].give();
  assert.equal(app.isHeardAt(app.requests.mic[0].stream, recorder), true);
  await app.tell('input-audio-device', 'headset');
  await app.requests.mic[1].give();
  assert.equal(app.isHeardAt(app.requests.mic[1].stream, recorder), true);
  await app.run('toggleRecording');
});

const HEADSET_MIC = ['audioinput', 'headset', 'Headset (USB)'];
const HEADSET_EARS = ['audiooutput', 'headset', 'Headset (USB)'];

const BUILT_IN = [
  ['audioinput', 'default', 'Built-in microphone'],
  ['audiooutput', 'default', 'Built-in speakers'],
];

const inChannel = () => store.dispatch(setCurrentChannel(getDefaultChannel({ channelId: 'channel' })));
const notices = () => store.getState().channelMessages.data.map(({ type, content, parameter }) => [type, content, parameter]);

test('a microphone that is pulled out is replaced by the one of the system, and used again when it is back', async (t) => {
  const app = await open(t, { getInputAudioDevice: () => 'headset' });
  inChannel();
  store.dispatch(clearChannelMessages());
  await app.plug(...BUILT_IN, HEADSET_MIC);
  await app.run('startSpeaking');
  await app.requests.mic[0].give();
  await app.plug(...BUILT_IN);
  await app.requests.mic[1].give();
  await app.plug(...BUILT_IN, HEADSET_MIC);
  await app.requests.mic[2].give();

  assert.deepEqual(
    app.requests.mic.map(({ deviceId }) => deviceId),
    ['headset', '', 'headset'],
  );

  assert.deepEqual([state().isMicTaken, state().isMicAvailable, app.dialogs], [true, true, []]);
  assert.deepEqual(notices(), [['info', 'message:audio-device-unavailable', { 0: 'Headset (USB)' }]]);
});

test('a microphone that is pulled out while nobody speaks is not opened, and the next time the one of the system is', async (t) => {
  const app = await open(t, { getInputAudioDevice: () => 'headset' });
  await app.plug(...BUILT_IN, HEADSET_MIC);
  await app.plug(...BUILT_IN);
  assert.equal(app.requests.mic.length, 0);
  await app.run('startSpeaking');
  assert.equal(app.requests.mic[0].deviceId, '');
});

test('speakers that are pulled out are replaced by those of the system for the voices and the sounds, and used again when they are back', async (t) => {
  const app = await open(t, { getOutputAudioDevice: () => 'headset', getIsStartSpeakingSoundEnabled: () => true, getSpeakingMode: () => 'key' });
  inChannel();
  store.dispatch(clearChannelMessages());
  await app.plug(...BUILT_IN, HEADSET_EARS);
  assert.equal(voicePlayer().deviceId, 'headset');
  await app.plug(...BUILT_IN);
  assert.equal(voicePlayer().deviceId, '');
  await app.run('startSpeaking');
  await app.requests.mic[0].give();
  await app.run('pressSpeakKey');
  assert.equal(sound.players.findLast(({ source }) => source === '/sounds/MicKeyDown.mp3').deviceId, '');
  await app.plug(...BUILT_IN, HEADSET_EARS);
  assert.equal(voicePlayer().deviceId, 'headset');
  assert.deepEqual(notices(), [['info', 'message:audio-device-unavailable', { 0: 'Headset (USB)' }]]);
});

test('a headset that is both is told of once', async (t) => {
  const app = await open(t, { getInputAudioDevice: () => 'headset', getOutputAudioDevice: () => 'headset' });
  inChannel();
  store.dispatch(clearChannelMessages());
  await app.plug(...BUILT_IN, HEADSET_MIC, HEADSET_EARS);
  await app.plug(...BUILT_IN);
  assert.equal(notices().length, 1);
});

test('another device that comes or goes changes nothing', async (t) => {
  const app = await open(t, { getInputAudioDevice: () => 'headset' });
  inChannel();
  store.dispatch(clearChannelMessages());
  await app.plug(...BUILT_IN, HEADSET_MIC, ['audioinput', 'webcam', 'Webcam']);
  await app.run('startSpeaking');
  await app.requests.mic[0].give();
  await app.plug(...BUILT_IN, HEADSET_MIC);
  assert.deepEqual([app.requests.mic.length, notices()], [1, []]);
});

test('outside of a channel nothing is written, as there is nobody to read it', async (t) => {
  const app = await open(t, { getInputAudioDevice: () => 'headset' });
  store.dispatch(setCurrentChannel(getDefaultChannel()));
  store.dispatch(clearChannelMessages());
  await app.plug(...BUILT_IN, HEADSET_MIC);
  await app.plug(...BUILT_IN);
  assert.deepEqual(notices(), []);
});

test('a sound that cannot be played is written to the log', async (t) => {
  const app = await open(t, { getSpeakingMode: () => 'key', getIsStartSpeakingSoundEnabled: () => true });
  const warnings = [];
  const { warn } = window.electronLog;
  window.electronLog.warn = (message) => void warnings.push(message);
  sound.failure = new Error('no device');

  t.after(() => {
    window.electronLog.warn = warn;
    sound.failure = null;
  });

  await app.run('startSpeaking');
  await app.requests.mic[0].give();
  store.dispatch(setWebRTC({ isMicTaken: true }));
  await app.run('pressSpeakKey');
  assert.deepEqual(warnings, ['[SOUND_PLAYER] Playing the sound startSpeaking failed: no device']);
});

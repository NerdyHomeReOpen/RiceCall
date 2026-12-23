import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openApp } from './web-rtc-stubs.mjs';

const DEVICES = [
  { device: 'speaker', volume: 'speakerVolume', isMuted: 'isSpeakerMuted', toggle: 'toggleSpeakerMuted' },
  { device: 'mic', volume: 'micVolume', isMuted: 'isMicMuted', toggle: 'toggleMicMuted' },
];

for (const { device, volume, isMuted, toggle } of DEVICES) {
  test(`${device}: a volume of 0 left by 0.4.1 opens muted and one click restores the previous volume`, async (t) => {
    const app = await openApp(t, { [`${device}-volume`]: '0', [`is-${device}-mute`]: 'true', [`previous-${device}-volume`]: '70' });
    assert.equal(app.volumes()[volume], 0);
    assert.equal(app.volumes()[isMuted], true);
    app.webRTC[toggle]();
    assert.equal(app.volumes()[volume], 70);
    assert.equal(app.volumes()[isMuted], false);
  });

  for (const previous of ['0', undefined, 'loud']) {
    test(`${device}: unmuting uses 50 when the previous volume is ${previous ?? 'missing'}`, async (t) => {
      const app = await openApp(t, { [`${device}-volume`]: '0', ...(previous === undefined ? {} : { [`previous-${device}-volume`]: previous }) });
      app.webRTC[toggle]();
      assert.equal(app.volumes()[volume], 50);
      assert.equal(app.volumes()[isMuted], false);
    });
  }

  test(`${device}: muting is kept after the App is opened again`, async (t) => {
    const first = await openApp(t, { [`${device}-volume`]: '40' });
    first.webRTC[toggle]();
    const second = await openApp(t, first.stored());
    assert.equal(second.volumes()[volume], 0);
    assert.equal(second.volumes()[isMuted], true);
    second.webRTC[toggle]();
    assert.equal(second.volumes()[volume], 40);
    assert.equal(second.volumes()[isMuted], false);
  });

  test(`${device}: opening the App keeps the saved volume and writes nothing`, async (t) => {
    const before = { [`${device}-volume`]: '40' };
    const app = await openApp(t, before);
    assert.equal(app.volumes()[volume], 40);
    assert.equal(app.volumes()[isMuted], false);
    assert.deepEqual(app.stored(), before);
  });

  test(`${device}: the muted state is only saved as the volume`, async (t) => {
    const app = await openApp(t, { [`${device}-volume`]: '40' });
    app.webRTC[toggle]();
    assert.deepEqual(app.stored(), { [`${device}-volume`]: '0', [`previous-${device}-volume`]: '40' });
  });
}

test('without any saved volume the mic and the speaker open at 100 and are not muted', async (t) => {
  const app = await openApp(t, {});
  assert.deepEqual(app.volumes(), { isMicMuted: false, isSpeakerMuted: false, micVolume: 100, speakerVolume: 100 });
});

test('changing the microphone amplification leaves a muted mic muted', async (t) => {
  const app = await openApp(t, { 'mic-volume': '0', 'previous-mic-volume': '70' });
  const gain = await app.takeMic();

  for (const isEnabled of [true, false]) {
    await app.changeMicrophoneAmplification(isEnabled);
    assert.equal(app.volumes().micVolume, 0);
    assert.equal(app.volumes().isMicMuted, true);
    assert.equal(gain.value, 0);
  }

  assert.deepEqual(app.stored(), { 'mic-volume': '0', 'previous-mic-volume': '70' });
});

test('changing the microphone amplification keeps the volume and applies the new gain', async (t) => {
  const app = await openApp(t, { 'mic-volume': '40' });
  const gain = await app.takeMic();
  assert.equal(gain.value, 0.4);
  await app.changeMicrophoneAmplification(true);
  assert.equal(gain.value, 2);
  await app.changeMicrophoneAmplification(false);
  assert.equal(gain.value, 0.4);
  assert.equal(app.volumes().micVolume, 40);
  assert.deepEqual(app.stored(), { 'mic-volume': '40' });
});

test('the mic opens with the saved volume while the microphone amplification is on', async (t) => {
  const app = await openApp(t, { 'mic-volume': '40' }, { isMicrophoneAmplificationEnabled: true });
  const gain = await app.takeMic();
  assert.equal(gain.value, 2);
  assert.equal(app.volumes().micVolume, 40);
});

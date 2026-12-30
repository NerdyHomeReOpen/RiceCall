import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.requestAnimationFrame = () => 1;
globalThis.window ??= {};

const { detectSpeaking } = await import('@/hooks/web-rtc/detect-speaking');
const { store } = await import('@/store');

// As a browser gives the samples: from 0 to 255, rounded down, with 128 in the middle.
const toByte = (sample) => Math.max(0, Math.min(255, Math.floor(128 * (1 + sample))));

function isSpeaking(samples) {
  const analyser = { getByteTimeDomainData: (data) => void samples.forEach((sample, index) => (data[index] = toByte(sample))) };
  detectSpeaking('ann', analyser, new Uint8Array(samples.length), { current: {} }, { current: null });
  return !!store.getState().webrtc.speakingById.ann;
}

const wave = (loudness) => Array.from({ length: 256 }, (_, index) => loudness * Math.sin(index / 5));

test('a sound that can be heard counts as speaking, and silence ends it', () => {
  assert.equal(isSpeaking(wave(0.5)), true);
  assert.equal(isSpeaking(wave(0)), false);
  assert.equal(isSpeaking(wave(0.02)), true);
  assert.equal(isSpeaking(wave(0)), false);
});

test('a noise that is too small for one step of the samples is silence, also where it is below the middle', () => {
  assert.equal(isSpeaking(wave(1e-6)), false);
  assert.equal(isSpeaking(Array(256).fill(-1e-9)), false);
  assert.equal(isSpeaking(wave(0.5)), true);
  assert.equal(isSpeaking(wave(1e-6)), false);
});

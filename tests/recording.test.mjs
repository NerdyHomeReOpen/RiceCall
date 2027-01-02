// A recording is written as WAV or MP3, and is kept until it is saved or the user gives it up.
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { act } from 'react';

import { openApp, sound } from './web-rtc-stubs.mjs';

const handlers = {};
const settings = {};

let ffmpegOutcome = 'end';

globalThis.recordTest = {
  ipcMain: { on: (channel, handler) => (handlers[channel] = handler), handle: (channel, handler) => (handlers[channel] = handler) },
  store: { get: (key) => settings[key] },
  convert: async (path, callbacks) => {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(path, 'half');

    if (ffmpegOutcome === 'end') callbacks.end();
    else callbacks.error(new Error('ffmpeg exited with code 1'), '', 'Unknown encoder libmp3lame');
  },
};

const STUBS = {
  'electron': 'export const app = { isPackaged: false }; export const { ipcMain } = globalThis.recordTest; export const dialog = {};',
  'ffmpeg-static': 'export default "";',
  'fluent-ffmpeg': `
    const ffmpeg = () => {
      const callbacks = {};
      const chain = { audioCodec: () => chain, audioBitrate: () => chain, on: (event, callback) => ((callbacks[event] = callback), chain), save: (path) => (setTimeout(() => globalThis.recordTest.convert(path, callbacks)), chain) };
      return chain;
    };
    ffmpeg.setFfmpegPath = () => {};
    export default ffmpeg;
  `,
  '@/main/electron': 'export const { store } = globalThis.recordTest;',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('stub:') ? { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

const { RecordedAudio } = await import('@/utils/recorded-audio');
const { registerRecordHandlers } = await import('@/main/record/electron');

registerRecordHandlers();

const RATE = 100;
const piece = (...samples) => Float32Array.from(samples);
const samplesOf = (wav) => [...new Int16Array(wav, 44)];

test('a recording becomes a WAV file with both channels in turn', () => {
  const audio = new RecordedAudio(RATE);
  audio.add(piece(0, 1), piece(-1, 0.5));
  audio.add(piece(2), piece(-2));
  const wav = audio.toWav();
  const view = new DataView(wav);
  const text = (offset) => Buffer.from(wav, offset, 4).toString();
  assert.deepEqual([text(0), text(8), text(12), text(36)], ['RIFF', 'WAVE', 'fmt ', 'data']);

  assert.deepEqual(
    [4, 16, 24, 28, 40].map((offset) => view.getUint32(offset, true)),
    [36 + 12, 16, RATE, RATE * 4, 12],
  );

  assert.deepEqual(
    [20, 22, 32, 34].map((offset) => view.getUint16(offset, true)),
    [1, 2, 4, 16],
  );

  assert.deepEqual(samplesOf(wav), [0, -32767, 32767, 16383, 32767, -32767]);
});

test('no sample is lost or moved in a recording of many pieces', () => {
  const audio = new RecordedAudio(RATE);
  const count = 1000;
  for (let i = 0; i < count; i += 8) audio.add(...[1, -1].map((sign) => Float32Array.from({ length: 8 }, (_, j) => (sign * (i + j + 0.5)) / 0x7fff)));
  assert.deepEqual(samplesOf(audio.toWav()), Array.from({ length: count }, (_, i) => [i, 0 - i]).flat());
});

test('a recording without any sound is an empty WAV file', () => {
  assert.equal(new RecordedAudio(RATE).toWav().byteLength, 44);
});

function openFolder(t, recordFormat, outcome = 'end') {
  const folder = mkdtempSync(join(tmpdir(), 'ricecall-record-'));
  Object.assign(settings, { recordSavePath: folder, recordFormat });
  ffmpegOutcome = outcome;
  const logged = [];
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, () => {});
  t.mock.method(window.electronLog, 'error', (...args) => void logged.push(args.join(' ')));

  t.after(() => {
    chmodSync(folder, 0o700);
    rmSync(folder, { recursive: true, force: true });
  });

  return { folder, logged, save: (bytes = [1, 2, 3]) => handlers['save-record']({}, Uint8Array.from(bytes).buffer) };
}

test('desktop: the recording is written to the chosen folder', async (t) => {
  const { folder, save } = openFolder(t, 'wav');
  assert.equal(await save(), true);
  const [name] = readdirSync(folder);
  assert.match(name, /^recording-.*\.wav$/);
  assert.deepEqual([...readFileSync(join(folder, name))], [1, 2, 3]);
});

test('desktop: a folder that cannot be written to is said', async (t) => {
  const { folder, save } = openFolder(t, 'wav');
  settings.recordSavePath = join(folder, 'file', 'below');
  const { writeFileSync } = await import('node:fs');
  writeFileSync(join(folder, 'file'), '');
  assert.equal(await save(), false);
});

test('desktop: an MP3 file that could be made', async (t) => {
  const { folder, save } = openFolder(t, 'mp3');
  assert.equal(await save(), true);
  assert.match(readdirSync(folder)[0], /\.mp3$/);
});

test('desktop: an MP3 file that could not be made leaves no half file, and the log has the reason of ffmpeg', async (t) => {
  const { folder, logged, save } = openFolder(t, 'mp3', 'error');
  assert.equal(await save(), false);
  assert.deepEqual(readdirSync(folder), []);
  assert.match(logged.join('\n'), /ffmpeg exited with code 1.*Unknown encoder libmp3lame/s);
});

// Some browsers begin to read the file only after the click, and a file that is gone by then is lost although it counted as saved.
test('web: the file can still be read a while after the download began', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { saveRecord } = await import('@/main/record/web');
  const link = { click: () => {} };
  const revoked = [];
  const { createElement } = document;
  document.createElement = () => link;
  t.after(() => void (document.createElement = createElement));
  t.mock.method(URL, 'revokeObjectURL', (url) => void revoked.push(url));
  assert.equal(await saveRecord(Uint8Array.from([1, 2, 3]).buffer), true);
  t.mock.timers.tick(59_000);
  assert.deepEqual(revoked, []);
  t.mock.timers.tick(1_000);
  assert.deepEqual(revoked, [link.href]);
});

// Records two samples and stops. `outcomes` says for each time whether the file could be written.
async function record(t, outcomes) {
  const saved = [];
  const questions = [];

  const own = {
    saveRecord: async (wav) => {
      saved.push(wav);
      const outcome = outcomes[saved.length - 1];
      if (outcome instanceof Error) throw outcome;
      return outcome;
    },
    askPopup: (type, id, data) => new Promise((resolve) => questions.push({ type, id, ...data, answer: (value) => act(async () => resolve(value)) })),
  };

  Object.assign(window.ipcRenderer, own);
  t.after(() => void Object.assign(window.ipcRenderer, { saveRecord: undefined, askPopup: undefined }));
  Object.values(sound).forEach((list) => Array.isArray(list) && (list.length = 0));
  const app = await openApp(t, {});
  await act(async () => void app.webRTC.toggleRecording());
  const recorder = sound.worklets.find(({ name }) => name === 'recorder-processor');
  recorder.port.onmessage({ data: { left: piece(1), right: piece(-1) } });
  await act(async () => void app.webRTC.toggleRecording());
  return { app, saved, questions, recorder };
}

test('a recording that was saved asks nothing', async (t) => {
  const { saved, questions } = await record(t, [true]);
  assert.deepEqual([saved.map(samplesOf), questions], [[[32767, -32767]], []]);
});

for (const [name, failure] of [
  ['could not be written', false],
  ['did not reach the main process', new Error('An object could not be cloned.')],
]) {
  test(`a recording that ${name} is saved again when the user wants it, as often as needed`, async (t) => {
    const { saved, questions } = await record(t, [failure, failure, true]);
    assert.deepEqual([questions[0].type, questions[0].message], ['dialogError', 'message:save-record-failed']);
    await questions[0].answer({ data: null });
    await questions[1].answer({ data: null });
    assert.deepEqual([saved.map(samplesOf), questions.length], [Array(3).fill([32767, -32767]), 2]);
  });
}

test('a recording that the user gives up with the cancel button is not saved again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { saved, questions } = await record(t, [false, true]);
  assert.equal(questions[0].isCancelAnswered, true);
  await questions[0].answer({ data: 'cancel' });
  await act(async () => t.mock.timers.tick(3_600_000));
  assert.deepEqual([saved.length, questions.length], [1, 1]);
});

test('closing the window keeps the recording, and the question comes back a minute later', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { saved, questions } = await record(t, [false, true]);

  for (const count of [1, 2]) {
    await questions.at(-1).answer(null);
    await act(async () => t.mock.timers.tick(59_000));
    assert.equal(questions.length, count);
    await act(async () => t.mock.timers.tick(1_000));
    assert.equal(questions.length, count + 1);
  }

  await questions.at(-1).answer({ data: null });
  assert.deepEqual(saved.map(samplesOf), Array(2).fill([32767, -32767]));
});

test('two recordings that wait are asked about in windows of their own', async (t) => {
  const { app, questions } = await record(t, [false, false]);
  await act(async () => void app.webRTC.toggleRecording());
  await act(async () => void app.webRTC.toggleRecording());
  assert.equal(new Set(questions.map(({ id }) => id)).size, 2);
});

test('what the audio thread still sends after the end is not in the next recording', async (t) => {
  const { app, saved, recorder } = await record(t, [true, true]);
  recorder.port.onmessage({ data: { left: piece(0.5), right: piece(0.5) } });
  await act(async () => void app.webRTC.toggleRecording());
  await act(async () => void app.webRTC.toggleRecording());
  assert.deepEqual(samplesOf(saved[1]), []);
});

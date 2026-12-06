import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';

const { watchDownload } = await import('@/main/app-update/download');
const { shouldQuitOnWindowClosed } = await import('@/main/app-update/decide');

function watch(updater) {
  const calls = { progress: [], downloaded: 0, errors: [] };

  const stop = watchDownload(updater, {
    onProgress: (percent) => calls.progress.push(percent),
    onDownloaded: () => calls.downloaded++,
    onError: (message) => calls.errors.push(message),
  });

  return { calls, stop };
}

test('download events reach the callbacks while watching', () => {
  const updater = new EventEmitter();
  const { calls } = watch(updater);
  updater.emit('download-progress', { percent: 42.7 });
  updater.emit('update-downloaded', {});
  updater.emit('error', new Error('network'));
  assert.deepEqual(calls, { progress: [42.7], downloaded: 1, errors: ['network'] });
});

test('after stopping, a later download does not trigger the startup install', () => {
  const updater = new EventEmitter();
  updater.on('error', () => {});
  const { calls, stop } = watch(updater);
  stop();
  updater.emit('download-progress', { percent: 10 });
  updater.emit('update-downloaded', {});
  updater.emit('error', new Error('later'));
  assert.deepEqual(calls, { progress: [], downloaded: 0, errors: [] });
  assert.equal(updater.listenerCount('update-downloaded'), 0);
});

test('closing the update window quits the App only before it opened and not while installing', () => {
  assert.equal(shouldQuitOnWindowClosed(false, { status: 'failed', version: '0.5.0', isMajor: true }), true);
  assert.equal(shouldQuitOnWindowClosed(false, { status: 'checking' }), true);
  assert.equal(shouldQuitOnWindowClosed(false, { status: 'installing', version: '0.5.0' }), false);
  assert.equal(shouldQuitOnWindowClosed(true, { status: 'failed', version: '0.4.1', isMajor: false }), false);
});

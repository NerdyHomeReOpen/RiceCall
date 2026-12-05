import assert from 'node:assert/strict';
import { test } from 'node:test';

const { decideStartup } = await import('@/main/app-update/decide');

const neverCalled = () => {
  throw new Error('check should not run');
};

test('a pending version newer than the running one means the last install failed, without checking again', async () => {
  assert.deepEqual(await decideStartup({ current: '0.4.0', pending: '0.4.1', check: neverCalled }), { kind: 'failed', version: '0.4.1', isMajor: false });
  assert.deepEqual(await decideStartup({ current: '0.4.0', pending: '0.5.0', check: neverCalled }), { kind: 'failed', version: '0.5.0', isMajor: true });
});

test('a failed or empty check opens the App', async () => {
  assert.deepEqual(await decideStartup({ current: '0.4.0', pending: null, check: () => Promise.reject(new Error('offline')) }), { kind: 'open' });
  assert.deepEqual(await decideStartup({ current: '0.4.0', pending: null, check: () => Promise.resolve(null) }), { kind: 'open' });
});

test('a check that never answers opens the App after the timeout', async () => {
  assert.deepEqual(await decideStartup({ current: '0.4.0', pending: null, check: () => new Promise(() => {}), timeoutMs: 20 }), { kind: 'open' });
});

test('a newer version is downloaded and marked minor or major', async () => {
  assert.deepEqual(await decideStartup({ current: '0.4.0', pending: null, check: () => Promise.resolve({ version: '0.4.1' }) }), { kind: 'download', version: '0.4.1', isMajor: false });
  assert.deepEqual(await decideStartup({ current: '0.4.1', pending: '0.4.1', check: () => Promise.resolve({ version: '0.5.0' }) }), { kind: 'download', version: '0.5.0', isMajor: true });
});

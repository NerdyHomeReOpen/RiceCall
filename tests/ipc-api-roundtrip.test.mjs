import assert from 'node:assert/strict';
import { test } from 'node:test';

// The facade picks the Electron bridge from the user agent when the modules load.
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Electron' }, configurable: true });

globalThis.window = { ipcRenderer: {} };

const { api } = await import('@/main/api');

// Electron copies an invoke reply with the structured clone algorithm.
function stubReply(result) {
  window.ipcRenderer.searchUser = async () => structuredClone(result);
}

test('a failure reaches the screen with its status, key and data intact', async () => {
  const result = { ok: false, error: { status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } } };
  stubReply(result);
  assert.deepEqual(await api.searchUser({ query: 'u1' }), result);
});

test('a success reaches the screen with its data and message intact', async () => {
  const result = { ok: true, data: [{ userId: 'u1' }], message: 'success' };
  stubReply(result);
  assert.deepEqual(await api.searchUser({ query: 'u1' }), result);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

const { ApiError } = await import('@/shared/api-error');
const { fromIpcResult } = await import('@/utils/ipc-result');

// Electron copies an invoke reply with the structured clone algorithm, which drops an Error's class and fields.
const acrossIpc = (value) => structuredClone(value);

test('a failure crosses IPC with its status, key and data intact', () => {
  const failure = { status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } };
  const result = acrossIpc({ ok: false, error: failure });
  assert.deepEqual(result, { ok: false, error: failure });

  assert.throws(
    () => fromIpcResult(result),
    (e) => {
      assert.ok(e instanceof ApiError);
      assert.deepEqual(e.failure, failure);
      return true;
    },
  );
});

test('a success crosses IPC as its data', () => {
  const result = acrossIpc({ ok: true, data: { userId: 'u1' }, message: 'success' });
  assert.deepEqual(result, { ok: true, data: { userId: 'u1' }, message: 'success' });
  assert.deepEqual(fromIpcResult(result), { userId: 'u1' });
});

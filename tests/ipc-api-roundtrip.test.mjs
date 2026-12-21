import assert from 'node:assert/strict';
import { test } from 'node:test';

const { ApiError } = await import('@/shared/api-error');
const { fromIpcResult, toIpcResult } = await import('@/utils/ipc-result');

// Electron copies an invoke reply with the structured clone algorithm, which drops an Error's class and fields.
const acrossIpc = (value) => structuredClone(value);

test('a failure crosses IPC with its status, key and data intact', async () => {
  const failure = { status: 429, message: 'message:too-many-requests', data: { retryAfterSeconds: 5 } };

  const result = acrossIpc(
    await toIpcResult(async () => {
      throw new ApiError(failure);
    }),
  );

  assert.deepEqual(result, { ok: false, error: failure });

  const thrown = (() => {
    try {
      fromIpcResult(result);
    } catch (e) {
      return e;
    }
  })();

  assert.ok(thrown instanceof ApiError);
  assert.deepEqual(thrown.failure, failure);
});

test('a success crosses IPC as its data', async () => {
  const result = acrossIpc(await toIpcResult(async () => ({ userId: 'u1' })));
  assert.deepEqual(result, { ok: true, data: { userId: 'u1' } });
  assert.deepEqual(fromIpcResult(result), { userId: 'u1' });
});

test('an error that is not an ApiError is not mistaken for a Main Service answer', async () => {
  await assert.rejects(
    toIpcResult(async () => {
      throw new RangeError('bug');
    }),
    RangeError,
  );
});

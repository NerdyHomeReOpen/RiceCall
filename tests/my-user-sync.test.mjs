import assert from 'node:assert/strict';
import { test } from 'node:test';

const { startMyUserSync } = await import('@/utils/my-user-sync');
const settle = () => new Promise((resolve) => setImmediate(resolve));
const loaded = (user) => ({ ok: true, data: user });
const NO_SESSION = { ok: true, data: null };

// Stands in for the main window: answers holds one entry per read, a result or a promise of one.
function openWindow(t, answers) {
  const listeners = { connect: new Set(), userUpdate: new Set() };
  const seen = { reads: 0, users: [], failures: [] };

  const subscribe = (event) => (callback) => {
    listeners[event].add(callback);
    return () => listeners[event].delete(callback);
  };

  const stop = startMyUserSync({
    fetchMyUser: async () => await answers[seen.reads++],
    onConnect: subscribe('connect'),
    onUserUpdate: subscribe('userUpdate'),
    onLoad: (user) => seen.users.push(user),
    onFailure: (failure) => seen.failures.push(failure),
  });

  t.after(stop);
  const emit = (event, ...args) => listeners[event].forEach((callback) => callback(...args));
  return { seen, emit, stop, listeners };
}

test('a window opened before the login reads the user once the socket connects', async (t) => {
  const { seen, emit } = openWindow(t, [NO_SESSION, loaded({ userId: 'u1', name: 'first' })]);
  await settle();
  assert.deepEqual(seen, { reads: 1, users: [], failures: [] });
  emit('connect');
  await settle();
  assert.deepEqual(seen, { reads: 2, users: [{ userId: 'u1', name: 'first' }], failures: [] });
});

test('a window that opens after the socket connected reads the user without waiting for it', async (t) => {
  const { seen } = openWindow(t, [loaded({ userId: 'u1' })]);
  await settle();
  assert.deepEqual(seen.users, [{ userId: 'u1' }]);
});

test('a second account that logs in replaces the first one', async (t) => {
  const { seen, emit } = openWindow(t, [loaded({ userId: 'u1' }), loaded({ userId: 'u2' })]);
  await settle();
  emit('connect');
  await settle();
  assert.deepEqual(seen.users.at(-1), { userId: 'u2' });
});

// Main Service writes the status and location after the socket connects, so the read may still carry the old ones.
test('updates that arrive during the read win over its answer', async (t) => {
  const answer = Promise.withResolvers();
  const { seen, emit } = openWindow(t, [answer.promise]);
  emit('userUpdate', { update: { status: 'online' } }, { update: { currentServerId: null } });
  answer.resolve(loaded({ userId: 'u1', name: 'first', status: 'offline', currentServerId: 's1' }));
  await settle();
  assert.deepEqual(seen.users, [{ userId: 'u1', name: 'first', status: 'online', currentServerId: null }]);
});

test('updates from before a read are not applied to it', async (t) => {
  const { seen, emit } = openWindow(t, [NO_SESSION, loaded({ userId: 'u1', status: 'busy' })]);
  await settle();
  emit('userUpdate', { update: { status: 'online' } });
  emit('connect');
  await settle();
  assert.deepEqual(seen.users, [{ userId: 'u1', status: 'busy' }]);
});

test('only the latest read counts', async (t) => {
  const slow = Promise.withResolvers();
  const { seen, emit } = openWindow(t, [slow.promise, loaded({ userId: 'u2' })]);
  emit('connect');
  await settle();
  slow.resolve(loaded({ userId: 'u1' }));
  await settle();
  assert.deepEqual(seen.users, [{ userId: 'u2' }]);
});

test('a failed read is reported with its reason', async (t) => {
  const error = { status: 500, message: 'message:get-user-failed' };
  const { seen } = openWindow(t, [{ ok: false, error }]);
  await settle();
  assert.deepEqual(seen, { reads: 1, users: [], failures: [error] });
});

test('a closed window ignores the pending answer and stops listening', async (t) => {
  const answer = Promise.withResolvers();
  const { seen, stop, listeners } = openWindow(t, [answer.promise]);
  stop();
  answer.resolve(loaded({ userId: 'u1' }));
  await settle();
  assert.deepEqual(seen.users, []);
  assert.deepEqual([listeners.connect.size, listeners.userUpdate.size], [0, 0]);
});

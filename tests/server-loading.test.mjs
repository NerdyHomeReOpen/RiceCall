import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { openApp } from './server-loading-stubs.mjs';

const NO_DATA = ['dialogError', 'message:connect-server-failed'];
const REFUSED = { ok: false, error: { status: 403, message: 'message:blocked-by-server' } };
const NO_ANSWER = { ok: false, error: { status: 0, message: 'message:request-timeout' } };
const refusal = (message) => ['openPopup', { id: 'alert', type: 'dialogAlert', initialData: { message } }];
const applicationOffer = (serverId) => ['openPopup', { id: 'applyMember', type: 'applyMember', initialData: { serverId, userId: 'me' } }];
const accepted = (serverId) => ['userUpdate', { update: { currentServerId: serverId, currentChannelId: `lobby-${serverId}` } }];

// Main Service sends the changes first and the answer after them.
async function letIn(app, serverId) {
  await app.receive(...accepted(serverId));
  await app.respond(serverId, { ok: true, data: { hasEntered: true } });
}

for (const [name, result] of [
  ['refused', REFUSED],
  ['not answered', NO_ANSWER],
  ['answered with the offer to apply', { ok: true, data: { hasEntered: false } }],
]) {
  test(`an entry that is ${name} stops loading at once, says nothing itself, and another group can be entered`, async (t) => {
    const app = await openApp(t);
    await app.enter('a');
    assert.equal(app.loading(), 'display-a');
    await app.respond('a', result);
    assert.equal(app.loading(), null);
    assert.deepEqual(app.dialogs, []);
    await app.enter('b');
    assert.equal(app.loading(), 'display-b');
    await letIn(app, 'b');
    assert.equal(app.loading(), null);
    assert.equal(app.currentServerId(), 'b');

    assert.deepEqual(app.sent, [
      ['connectServer', { serverId: 'a' }],
      ['connectServer', { serverId: 'b' }],
    ]);
  });
}

for (const [name, event] of [
  ['another alert', refusal('message:blocked-by-server')],
  ['an update that leaves the location alone', ['userUpdate', { update: { status: 'idle' } }]],
  ['leaving the previous server', ['userUpdate', { update: { currentServerId: null, currentChannelId: null } }]],
]) {
  test(`${name} does not stop loading`, async (t) => {
    const app = await openApp(t);
    await app.enter('a');
    await app.receive(...event);
    assert.equal(app.loading(), 'display-a');
  });
}

test('a slow server keeps loading until its data arrives', async (t) => {
  const answer = Promise.withResolvers();
  const app = await openApp(t, { fetchServer: () => answer.promise });
  await app.enter('a');
  await letIn(app, 'a');
  await app.wait(40_000);
  assert.equal(app.loading(), 'display-a');
  answer.resolve({ ok: true, data: { serverId: 'a', properties: { serverPermissionLevel: 1 } } });
  await app.wait(0);
  assert.equal(app.loading(), null);
  assert.equal(app.currentServerId(), 'a');
  await app.wait(90_000);
  assert.deepEqual(app.dialogs, []);
});

test('server data that never arrives does not load forever', async (t) => {
  const app = await openApp(t, { fetchServer: () => new Promise(() => {}) });
  await app.enter('a');
  await letIn(app, 'a');
  await app.wait(90_000);
  assert.equal(app.loading(), null);
  assert.deepEqual(app.dialogs, [NO_DATA]);
});

for (const [result, reason] of [
  [{ ok: false, error: { status: 0, message: 'message:request-timeout' } }, 'message:request-timeout'],
  [{ ok: true, data: null }, 'message:connect-server-failed'],
]) {
  test(`server data that cannot be read stops loading with its reason: ${reason}`, async (t) => {
    const app = await openApp(t, { fetchServer: async () => result });
    await app.enter('a');
    await letIn(app, 'a');
    assert.equal(app.loading(), null);
    assert.deepEqual(app.dialogs, [['dialogError', reason]]);
  });
}

test('a server that is already open stops loading once Main Service answers', async (t) => {
  const app = await openApp(t);
  await app.enter('a');
  await letIn(app, 'a');
  await app.enter('a');
  assert.equal(app.loading(), 'display-a');
  await app.respond('a', { ok: true, data: { hasEntered: true } });
  assert.equal(app.loading(), null);
});

test('after closing, the late refusal of the first server leaves the second one loading', async (t) => {
  const app = await openApp(t);
  await app.enter('a');
  await app.close();
  assert.equal(app.loading(), null);
  await app.enter('b');
  await app.respond('a', REFUSED);
  assert.equal(app.loading(), 'display-b');
  await app.respond('b', REFUSED);
  assert.equal(app.loading(), null);
});

test('after closing, the late success of the first server leaves the second one loading', async (t) => {
  const app = await openApp(t);
  await app.enter('a');
  await app.close();
  await app.enter('b');
  await letIn(app, 'a');
  assert.equal(app.loading(), 'display-b');
  await letIn(app, 'b');
  assert.equal(app.loading(), null);
  assert.equal(app.currentServerId(), 'b');
});

test('the same server can be entered again after closing', async (t) => {
  const app = await openApp(t);
  await app.enter('a');
  await app.close();
  await app.enter('a');
  await app.respond('a', REFUSED);
  assert.equal(app.loading(), 'display-a');
  await letIn(app, 'a');
  assert.equal(app.loading(), null);
  assert.equal(app.currentServerId(), 'a');
});

// A screen that sends connectServer itself would load without anything watching for the answer.
test('servers are entered through the Loading provider only', () => {
  const directory = fileURLToPath(new URL('../src/', import.meta.url));

  const senders = readdirSync(directory, { recursive: true })
    .filter((file) => /\.tsx?$/.test(file) && /send\('connectServer'/.test(readFileSync(join(directory, file), 'utf8')))
    .map((file) => file.replaceAll('\\', '/'));

  assert.deepEqual(senders, ['providers/Loading.tsx']);
});

test('a server for members only explains itself before it asks for an application', async (t) => {
  const app = await openApp(t);
  await app.enter('a');
  await app.receive(...applicationOffer('a'));
  assert.deepEqual(app.popups, [['membersOnlyServer', { serverId: 'a', userId: 'me' }]]);
});

const LOGOUT_NOTICE = ['openPopup', { id: 'logout', type: 'dialogAlert', initialData: { message: 'message:others-device-login' } }];

test('the notice about a login on another device logs out once it is confirmed, also when another notice came after it', async (t) => {
  const app = await openApp(t);
  await app.receive(...LOGOUT_NOTICE);
  await app.receive(...refusal('message:server-is-blocked'));

  assert.deepEqual(app.dialogs, [
    ['dialogAlert', 'message:others-device-login'],
    ['dialogAlert', 'message:server-is-blocked'],
  ]);

  assert.equal(
    app.sent.some(([event]) => event === 'logout'),
    false,
  );

  await app.answer('logout', { data: null });
  assert.equal(app.sent.filter(([event]) => event === 'logout').length, 1);
});

test('the notice about a login on another device does not log out when it is closed', async (t) => {
  const app = await openApp(t);
  await app.receive(...LOGOUT_NOTICE);
  await app.answer('logout', null);

  assert.equal(
    app.sent.some(([event]) => event === 'logout'),
    false,
  );
});

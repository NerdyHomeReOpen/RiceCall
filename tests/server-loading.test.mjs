import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { openApp } from './server-loading-stubs.mjs';

const ANSWER_TIMEOUT_MS = 15_000;
const NO_ANSWER = ['dialogError', 'message:connect-server-failed'];

// What Main Service sends for each outcome of connectServer.
const refusal = (message) => ['openPopup', { id: 'alert', type: 'dialogAlert', initialData: { message } }];

const applicationOffer = (serverId) => ['openPopup', { id: 'applyMember', type: 'applyMember', initialData: { serverId, userId: 'me' } }];
const failure = (message) => ['socket-failure', { status: 500, message }];
const accepted = (serverId) => ['userUpdate', { update: { currentServerId: serverId, currentChannelId: `lobby-${serverId}` } }];

const REFUSALS = [
  refusal('message:server-is-blocked'),
  refusal('message:blocked-by-server'),
  refusal('message:temporary-kicked-by-server'),
  refusal('message:not-receive-application'),
  applicationOffer('a'),
  failure('message:connect-server-failed'),
  failure('message:data-not-found'),
  failure('message:invalid-request'),
  failure('message:socket-error'),
];

for (const answer of REFUSALS) {
  const [, { type = 'error', message, initialData }] = answer;

  test(`a refused server stops loading and another one can be entered: ${message ?? initialData.message ?? type}`, async (t) => {
    const app = await openApp(t);
    await app.enter('a');
    assert.equal(app.loading(), 'display-a');
    await app.receive(...answer);
    assert.equal(app.loading(), null);
    await app.enter('b');
    assert.equal(app.loading(), 'display-b');
    await app.receive(...accepted('b'));
    assert.equal(app.loading(), null);
    assert.equal(app.currentServerId(), 'b');

    assert.deepEqual(app.sent, [
      ['connectServer', { serverId: 'a' }],
      ['connectServer', { serverId: 'b' }],
    ]);
  });
}

for (const [name, event] of [
  ['another alert', refusal('message:wrong-password')],
  ['an application form for another server', applicationOffer('b')],
  ['the failure of another request', failure('message:too-many-messages')],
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

for (const lost of [false, true]) {
  test(`no answer${lost ? ' because the connection was lost' : ''} stops loading after a while and says so`, async (t) => {
    const app = await openApp(t);
    await app.enter('a');
    if (lost) await app.receive('disconnect', 'transport close');
    await app.wait(ANSWER_TIMEOUT_MS - 1);
    assert.equal(app.loading(), 'display-a');
    await app.wait(1);
    assert.equal(app.loading(), null);
    assert.deepEqual(app.dialogs, [NO_ANSWER]);
    await app.enter('b');
    await app.receive(...accepted('b'));
    assert.equal(app.currentServerId(), 'b');
    await app.wait(ANSWER_TIMEOUT_MS * 10);
    assert.deepEqual(app.dialogs, [NO_ANSWER]);
  });
}

test('a slow server keeps loading until its data arrives', async (t) => {
  const answer = Promise.withResolvers();
  const app = await openApp(t, { fetchServer: () => answer.promise });
  await app.enter('a');
  await app.wait(ANSWER_TIMEOUT_MS - 1);
  await app.receive(...accepted('a'));
  await app.wait(40_000);
  assert.equal(app.loading(), 'display-a');
  answer.resolve({ ok: true, data: { serverId: 'a', properties: { serverPermissionLevel: 1 } } });
  await app.wait(0);
  assert.equal(app.loading(), null);
  assert.equal(app.currentServerId(), 'a');
  assert.deepEqual(app.dialogs, []);
});

test('server data that never arrives does not load forever', async (t) => {
  const app = await openApp(t, { fetchServer: () => new Promise(() => {}) });
  await app.enter('a');
  await app.receive(...accepted('a'));
  await app.wait(90_000);
  assert.equal(app.loading(), null);
  assert.deepEqual(app.dialogs, [NO_ANSWER]);
});

for (const [result, reason] of [
  [{ ok: false, error: { status: 0, message: 'message:request-timeout' } }, 'message:request-timeout'],
  [{ ok: true, data: null }, 'message:connect-server-failed'],
]) {
  test(`server data that cannot be read stops loading with its reason: ${reason}`, async (t) => {
    const app = await openApp(t, { fetchServer: async () => result });
    await app.enter('a');
    await app.receive(...accepted('a'));
    assert.equal(app.loading(), null);
    assert.deepEqual(app.dialogs, [['dialogError', reason]]);
  });
}

test('a server that is already open stops loading once Main Service answers', async (t) => {
  const app = await openApp(t);
  await app.enter('a');
  await app.receive(...accepted('a'));
  await app.enter('a');
  assert.equal(app.loading(), 'display-a');
  await app.receive(...accepted('a'));
  assert.equal(app.loading(), null);
});

test('after closing, the late refusal of the first server leaves the second one loading', async (t) => {
  const app = await openApp(t);
  await app.enter('a');
  await app.close();
  assert.equal(app.loading(), null);
  await app.enter('b');
  await app.receive(...refusal('message:blocked-by-server'));
  assert.equal(app.loading(), 'display-b');
  await app.receive(...refusal('message:blocked-by-server'));
  assert.equal(app.loading(), null);
});

test('after closing, the late success of the first server leaves the second one loading', async (t) => {
  const app = await openApp(t);
  await app.enter('a');
  await app.close();
  await app.enter('b');
  await app.receive(...accepted('a'));
  assert.equal(app.loading(), 'display-b');
  await app.receive(...accepted('b'));
  assert.equal(app.loading(), null);
  assert.equal(app.currentServerId(), 'b');
});

test('after closing, a first server without an answer neither stops the second one nor shows a dialog', async (t) => {
  const app = await openApp(t);
  await app.enter('a');
  await app.close();
  await app.wait(ANSWER_TIMEOUT_MS - 1000);
  await app.enter('b');
  await app.wait(1000);
  assert.equal(app.loading(), 'display-b');
  assert.deepEqual(app.dialogs, []);
  await app.receive(...refusal('message:blocked-by-server'));
  assert.equal(app.loading(), null);
});

test('the same server can be entered again after closing', async (t) => {
  const app = await openApp(t);
  await app.enter('a');
  await app.close();
  await app.enter('a');
  await app.receive(...refusal('message:blocked-by-server'));
  assert.equal(app.loading(), 'display-a');
  await app.receive(...accepted('a'));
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

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { json } from './api-stubs.mjs';
import { startApp } from './main-process-stubs.mjs';

const LOGIN_PATHS = ['/token/verify', '/account/login'];
const NO_ANSWER = new TypeError('fetch failed');
const HTML = undefined;
const accept = (token) => [200, { message: 'success', data: { token } }];
const refuse = (message, status = 401) => [status, { message }];

// Starts the App with what the last run stored. requests holds every login request; each waits until the test answers it.
async function open(t, stored) {
  const requests = [];

  const fetch = async (url, init) => {
    const { pathname } = new URL(url, 'https://api.example');
    if (!LOGIN_PATHS.includes(pathname)) return Response.json({});
    return await new Promise((resolve, reject) => requests.push({ pathname, body: JSON.parse(init.body), resolve, reject }));
  };

  const app = await startApp(t, { isLoggedIn: false, stored, fetch });
  await app.settle();

  const answer = async (status, body) => {
    // Main Service is asked again after a 503, each time a little later.
    do {
      const request = requests.find((entry) => !entry.isAnswered);
      if (!request) return;
      request.isAnswered = true;

      if (status instanceof Error) request.reject(status);
      else request.resolve(json(status, body));

      await app.settle();
      if (status === 503) await app.wait(10_000);
    } while (status === 503);
  };

  // Which window is shown, the token on the disk and the dialogs that are open.
  const state = () => ({
    shown: [app.mainWindow.isShown && 'main', app.authWindow.isShown && 'login'].filter(Boolean),
    token: app.stored('autoLoginToken'),
    dialogs: Object.keys(app.popups()),
  });

  return { ...app, requests, answer, state };
}

const dialogMessage = (app, id) => {
  const event = {};
  app.ipc.emit(`get-initial-data?id=${id}`, event);
  return event.returnValue.message;
};

for (const [name, answer, message] of [
  ['no answer', [NO_ANSWER], 'message:service-unavailable'],
  ['an answer that took too long', [new DOMException('timed out', 'TimeoutError')], 'message:request-timeout'],
  ['502', [502, HTML], 'message:service-unavailable'],
  ['503', [503, HTML], 'message:service-unavailable'],
  ['429', refuse('message:too-many-requests', 429), 'message:too-many-requests'],
]) {
  test(`${name} keeps the login, says so and logs in at the next start`, async (t) => {
    const app = await open(t, { autoLoginToken: 'kept' });
    await app.answer(...answer);
    assert.deepEqual(app.state(), { shown: ['login'], token: 'kept', dialogs: ['dialogError'] });
    assert.equal(dialogMessage(app, 'dialogError'), message);
    t.mock.timers.reset();
    const next = await open(t, { autoLoginToken: app.stored('autoLoginToken') });
    await next.answer(...accept('renewed'));
    assert.deepEqual(next.state(), { shown: ['main'], token: 'renewed', dialogs: [] });
  });
}

test('an ended login is dropped without a message', async (t) => {
  const app = await open(t, { autoLoginToken: 'ended' });
  await app.answer(...refuse('message:login-required'));
  assert.deepEqual(app.state(), { shown: ['login'], token: '', dialogs: [] });
});

for (const message of ['message:account-suspended', 'message:unactivated-account']) {
  test(`${message} drops the login and gives the reason`, async (t) => {
    const app = await open(t, { autoLoginToken: 'refused' });
    await app.answer(...refuse(message, 403));
    assert.deepEqual(app.state(), { shown: ['login'], token: '', dialogs: ['dialogAlert'] });
    assert.equal(dialogMessage(app, 'dialogAlert'), message);
  });
}

test('an old version keeps the login and starts the update', async (t) => {
  const app = await open(t, { autoLoginToken: 'kept' });
  await app.answer(...refuse('message:version-too-low', 400));
  assert.equal(app.stored('autoLoginToken'), 'kept');
  assert.ok(app.popups().appUpdate);
});

test('logging in by hand replaces the kept login', async (t) => {
  const app = await open(t, { autoLoginToken: 'kept' });
  await app.answer(NO_ANSWER);
  void app.loginByHand({ account: 'other', password: 'secret', isAutoLoginEnabled: true });
  await app.answer(...accept('other'));
  assert.deepEqual([app.state().shown, app.stored('autoLoginToken')], [['main'], 'other']);
});

for (const [name, answer] of [
  ['accepted', accept('kept')],
  ['refused', refuse('message:login-required')],
  ['not checked', [NO_ANSWER]],
]) {
  test(`a login by hand stays when the kept one is ${name} after it`, async (t) => {
    const app = await open(t, { autoLoginToken: 'kept' });
    const [kept] = app.requests;
    kept.isAnswered = true;
    void app.loginByHand({ account: 'other', password: 'secret', isAutoLoginEnabled: true });
    await app.answer(...accept('other'));
    kept.isAnswered = false;
    await app.answer(...answer);
    assert.deepEqual(app.state(), { shown: ['main'], token: 'other', dialogs: [] });
  });
}

test('the kept login does not take over while the user logs in by hand', async (t) => {
  const app = await open(t, { autoLoginToken: 'kept' });
  void app.loginByHand({ account: 'other', password: 'secret', isAutoLoginEnabled: true });
  await app.answer(...accept('renewed'));
  assert.deepEqual(app.state(), { shown: ['login'], token: 'renewed', dialogs: [] });
  await app.answer(...accept('other'));
  assert.deepEqual(app.state(), { shown: ['main'], token: 'other', dialogs: [] });
});

test('changing the server drops the login of the other one', async (t) => {
  const app = await open(t, { autoLoginToken: 'kept' });
  await app.answer(NO_ANSWER);
  app.ipc.emit('change-environment', {}, 'dev');
  await app.settle();
  assert.deepEqual([app.stored('env'), app.stored('autoLoginToken')], ['dev', '']);
});

for (const [name, answer] of [
  ['accepts', accept('renewed')],
  ['does not answer', [NO_ANSWER]],
]) {
  test(`the server that was left ${name} and nothing happens`, async (t) => {
    const app = await open(t, { autoLoginToken: 'kept' });
    app.ipc.emit('change-environment', {}, 'dev');
    await app.answer(...answer);
    assert.deepEqual(app.state(), { shown: ['login'], token: '', dialogs: [] });
  });
}

test('choosing the server in use keeps the login', async (t) => {
  const app = await open(t, { autoLoginToken: 'kept', env: 'dev' });
  await app.answer(NO_ANSWER);
  app.ipc.emit('change-environment', {}, 'dev');
  await app.settle();
  assert.equal(app.stored('autoLoginToken'), 'kept');
});

test('logging out leaves nothing to log in with at the next start', async (t) => {
  const app = await open(t, { autoLoginToken: 'kept' });
  await app.answer(...accept('kept'));
  await app.logout();
  assert.deepEqual(app.state(), { shown: ['login'], token: '', dialogs: [] });
  t.mock.timers.reset();
  const next = await open(t, { autoLoginToken: app.stored('autoLoginToken') });
  assert.deepEqual([next.requests.length, next.state().shown], [0, ['login']]);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { json } from './api-stubs.mjs';
import { NO_ANSWER, openTab } from './web-page-stubs.mjs';

const UNAVAILABLE = ['dialogError', 'message:service-unavailable'];
const HTML = undefined;
const accept = (token) => [200, { message: 'success', data: { token } }];
const refuse = (message, status = 401) => [status, { message }];

for (const [name, answer, shown] of [
  ['no answer', [NO_ANSWER], UNAVAILABLE],
  ['an answer that took too long', [new DOMException('timed out', 'TimeoutError')], ['dialogError', 'message:request-timeout']],
  ['502', [502, HTML], UNAVAILABLE],
  ['503', [503, HTML], UNAVAILABLE],
  ['429', refuse('message:too-many-requests', 429), ['dialogError', 'message:too-many-requests']],
]) {
  test(`${name} keeps the login, says so once and logs in after a reload`, async (t) => {
    const tab = openTab(t, { token: 'kept' });
    const home = await tab.load('/');
    await tab.answer(...answer);
    assert.deepEqual([home.sentTo, home.shown, tab.storedToken()], ['/auth', [], 'kept']);
    const asked = tab.requests.length;
    const loginPage = await tab.follow();
    assert.deepEqual([loginPage.shown, loginPage.sentTo, tab.requests.length], [[shown], null, asked]);
    const reloaded = await tab.reload();
    await tab.answer(...accept('renewed'));
    assert.deepEqual([reloaded.shown, reloaded.sentTo, reloaded.isReplaced], [[], '/', true]);
    await tab.follow();
    assert.equal(tab.requests.at(-1).body.token, 'renewed');
    await tab.answer(...accept('renewed'));
    assert.deepEqual([tab.connections, tab.page.sentTo], [['renewed'], null]);
  });
}

test('a login page that still gets no answer says so once and stays', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  const page = await tab.load('/auth');
  await tab.answer(NO_ANSWER);
  assert.deepEqual([page.shown, page.sentTo, tab.storedToken()], [[UNAVAILABLE], null, 'kept']);
  const reloaded = await tab.reload();
  await tab.answer(...accept('kept'));
  assert.deepEqual([reloaded.shown, reloaded.sentTo], [[], '/']);
});

test('a login page that fails before its popups are there still says so', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  const page = await tab.load('/auth', { hasPopups: false });
  await tab.answer(NO_ANSWER);
  page.mountPopups();
  assert.deepEqual([page.shown, page.sentTo], [[UNAVAILABLE], null]);
});

// Main Service tells a user only once, right after the connection, which channel to join again. The screens that hear it are drawn once their strings are there.
test('the login waits for the strings of the chosen language and of the default one', async (t) => {
  const waiting = [];
  const tab = openTab(t, { token: 'kept', strings: (path) => new Promise((resolve) => waiting.push({ path, send: () => resolve(json(200, { path })) })) });
  localStorage.setItem('locale', JSON.stringify('en-US'));
  await tab.load('/');
  assert.deepEqual([waiting.map(({ path }) => path), tab.requests.length], [['/manifest.json'], 0]);
  waiting.shift().send();
  await tab.settle();
  const last = waiting.pop();
  assert.deepEqual([...new Set([...waiting, last].map(({ path }) => path.split('/')[2]))], ['en-US', 'zh-TW']);
  waiting.forEach(({ send }) => send());
  await tab.settle();
  assert.equal(tab.requests.length, 0);
  last.send();
  await tab.settle();
  assert.equal(tab.requests.length, 1);
  await tab.answer(...accept('kept'));
  assert.deepEqual(tab.connections, ['kept']);
});

for (const [name, strings] of Object.entries({
  'the manifest cannot be read': async (path) => (path === '/manifest.json' ? json(404, {}) : json(200, {})),
  'a file cannot be read': async (path) => (path.endsWith('/rpc.json') ? json(404, {}) : json(200, { version: 'v1' })),
  'nothing can be read': () => Promise.reject(NO_ANSWER),
})) {
  test(`the login goes on when ${name}`, async (t) => {
    const tab = openTab(t, { token: 'kept', strings });
    await tab.load('/');
    await tab.answer(...accept('kept'));
    assert.deepEqual(tab.connections, ['kept']);
  });
}

for (const path of ['/', '/auth']) {
  test(`reloading ${path} again and again before the answer keeps the login`, async (t) => {
    const tab = openTab(t, { token: 'kept' });
    await tab.load(path);
    const pages = [];
    for (let i = 0; i < 4; i++) pages.push(await tab.reload());
    await tab.answer(...accept('kept'));

    assert.deepEqual(
      pages.map((page) => [page.pathname, page.shown]),
      Array(4).fill([path, []]),
    );

    assert.equal(tab.storedToken(), 'kept');
    assert.deepEqual([tab.page.sentTo, tab.connections], path === '/' ? [null, ['kept']] : ['/', []]);
  });
}

for (const path of ['/', '/auth']) {
  test(`an ended login is dropped on ${path} without a message`, async (t) => {
    const tab = openTab(t, { token: 'ended' });
    const page = await tab.load(path);
    await tab.answer(...refuse('message:login-required'));
    assert.deepEqual([tab.storedToken(), page.shown, page.sentTo], ['', [], path === '/' ? '/auth' : null]);
    const next = path === '/' ? await tab.follow() : await tab.reload();
    assert.deepEqual([next.shown, next.sentTo, tab.requests.length], [[], null, 1]);
  });

  for (const message of ['message:account-suspended', 'message:unactivated-account']) {
    test(`${message} on ${path} drops the login and gives the reason once`, async (t) => {
      const tab = openTab(t, { token: 'refused' });
      const page = await tab.load(path);
      await tab.answer(...refuse(message, 403));
      const loginPage = path === '/' ? await tab.follow() : page;
      assert.deepEqual([tab.storedToken(), loginPage.shown, loginPage.sentTo], ['', [['dialogAlert', message]], null]);
      const reloaded = await tab.reload();
      assert.deepEqual([reloaded.shown, reloaded.sentTo, tab.requests.length], [[], null, 1]);
    });
  }
}

test('an old version keeps the login and never reloads by itself', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  const shown = [['dialogAlert', 'message:web-version-too-low']];
  await tab.load('/');
  await tab.answer(...refuse('message:version-too-low', 400));
  const loginPage = await tab.follow();
  assert.deepEqual([loginPage.shown, loginPage.sentTo, tab.requests.length], [shown, null, 1]);
  const reloaded = await tab.reload();
  await tab.answer(...refuse('message:version-too-low', 400));
  assert.deepEqual([reloaded.shown, reloaded.sentTo, tab.storedToken()], [shown, null, 'kept']);
});

test('logging in by hand replaces the kept login', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  await tab.load('/auth');
  await tab.answer(NO_ANSWER);
  void tab.page.main.login({ account: 'other', password: 'secret', isAutoLoginEnabled: true });
  await tab.answer(...accept('other'));
  assert.deepEqual([tab.storedToken(), tab.page.sentTo], ['other', '/']);
  await tab.follow();
  assert.equal(tab.requests.at(-1).body.token, 'other');
});

for (const [name, answer] of [
  ['accepted', accept('kept')],
  ['refused', refuse('message:login-required')],
  ['not checked', [NO_ANSWER]],
]) {
  test(`a login by hand stays when the kept one is ${name} after it`, async (t) => {
    const tab = openTab(t, { token: 'kept' });
    const page = await tab.load('/auth');
    const [kept] = tab.requests;
    kept.isAnswered = true;
    void page.main.login({ account: 'other', password: 'secret', isAutoLoginEnabled: true });
    await tab.answer(...accept('other'));
    kept.isAnswered = false;
    await tab.answer(...answer);
    assert.deepEqual([tab.storedToken(), page.sentTo, page.shown], ['other', '/', []]);
  });
}

test('the kept login does not take over while the user logs in by hand', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  const page = await tab.load('/auth');
  void page.main.login({ account: 'other', password: 'secret', isAutoLoginEnabled: true });
  await tab.answer(...accept('renewed'));
  assert.deepEqual([page.sentTo, tab.storedToken()], [null, 'renewed']);
  await tab.answer(...accept('other'));
  assert.deepEqual([page.sentTo, tab.storedToken()], ['/', 'other']);
});

test('changing the server drops the login of the other one', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  const page = await tab.load('/auth');
  await tab.answer(NO_ANSWER);
  await page.main.changeEnvironment('dev');
  assert.equal(tab.storedToken(), '');
  const reloaded = await tab.reload();
  assert.deepEqual([reloaded.sentTo, reloaded.shown], [null, []]);

  assert.deepEqual(
    tab.requests.map(({ origin }) => origin),
    ['https://api.example'],
  );
});

for (const [name, answer] of [
  ['accepts', accept('renewed')],
  ['does not answer', [NO_ANSWER]],
]) {
  test(`the server that was left ${name} and nothing happens`, async (t) => {
    const tab = openTab(t, { token: 'kept' });
    const page = await tab.load('/auth');
    await page.main.changeEnvironment('dev');
    await tab.answer(...answer);
    assert.deepEqual([tab.storedToken(), page.sentTo, page.shown], ['', null, []]);
  });
}

test('choosing the server in use keeps the login', async (t) => {
  const tab = openTab(t, { token: 'kept', env: 'dev' });
  const page = await tab.load('/auth');
  await tab.answer(NO_ANSWER);
  await page.main.changeEnvironment('dev');
  assert.equal(tab.storedToken(), 'kept');
});

test('logging out stays on the login page after a reload', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  const home = await tab.load('/');
  await tab.answer(...accept('kept'));
  await home.main.logout();
  assert.deepEqual([home.sentTo, tab.storedToken()], ['/auth', '']);
  await tab.follow();
  const reloaded = await tab.reload();
  assert.deepEqual([reloaded.sentTo, tab.requests.length], [null, 1]);
});

test('a refused login does not drop the one that another tab stored meanwhile', async (t) => {
  const tab = openTab(t, { token: 'expired' });
  await tab.load('/');
  tab.storeToken('renewed');
  await tab.answer(...refuse('message:login-required'));
  assert.deepEqual([tab.storedToken(), tab.page.sentTo], ['renewed', '/auth']);
  await tab.follow();
  await tab.answer(...accept('renewed'));
  assert.equal(tab.page.sentTo, '/');
});

test('Back leads neither to the login page after a login, nor to the home page after a logout', async (t) => {
  const tab = openTab(t);
  const loginPage = await tab.load('/auth');
  void loginPage.main.login({ account: 'somebody', password: 'a password', isAutoLoginEnabled: false });
  await tab.settle();
  await tab.answer(...accept('by-hand'));
  assert.deepEqual([loginPage.sentTo, loginPage.isReplaced], ['/', true]);
  const home = await tab.follow();
  await tab.answer(...accept('by-hand'));
  await home.main.logout();
  assert.deepEqual([home.sentTo, home.isReplaced], ['/auth', true]);
});

// Who chose to log in automatically is logged in the next time the App is opened. Everybody else sees the login page, and their login is on no disk.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { json } from './api-stubs.mjs';
import { startApp } from './main-process-stubs.mjs';
import { NO_ANSWER, openTab } from './web-page-stubs.mjs';

const { toStorageKey } = await import('@/main/web-store');
const accept = (token) => [200, { message: 'success', data: { token } }];
const ACCOUNTS = { ann: { isAutoLoginEnabled: true, rememberAccount: true }, ben: { isAutoLoginEnabled: false, rememberAccount: true } };

// Both versions of the App. `disk` is everything that is still there after the App or the tab was closed, and `reopen` is the next time.
const PLATFORMS = {
  desktop: async (t, { saved = {}, lastAccount = null } = {}) => {
    const requests = [];
    const expired = new Set();

    const fetch = async (url, init) => {
      const { pathname } = new URL(url, 'https://api.example');
      if (['/token/verify', '/account/login'].includes(pathname)) return await new Promise((resolve, reject) => requests.push({ pathname, body: JSON.parse(init.body), resolve, reject }));
      return [...expired].some((token) => init?.headers?.Authorization === `Bearer ${token}`) ? json(401, { message: 'message:login-required' }) : json(200, { message: 'ok', data: [] });
    };

    t.mock.timers.reset();
    const app = await startApp(t, { isLoggedIn: false, stored: saved, lastAccount, fetch });

    return {
      requests,
      expired,
      settle: app.settle,
      login: (account, isAutoLoginEnabled) => app.loginByHand({ account, password: 'secret', isAutoLoginEnabled }),
      logout: () => app.logout(),
      changeServer: async (environment) => void app.ipc.emit('change-environment', {}, environment),
      read: () => app.invoke('fetch-friends', { userId: 'me' }),
      refresh: async () => app.loadPage(),
      receiveToken: async (token) => void app.receive('tokenUpdate', { token }),
      disk: () => app.disk(),
      isInside: () => app.mainWindow.isShown && !app.authWindow.isShown,
      reopen: async () => await PLATFORMS.desktop(t, { saved: JSON.parse(JSON.stringify(app.disk())), lastAccount }),
    };
  },
  web: async (t, { saved = {}, lastAccount = null, values } = {}) => {
    t.mock.timers.reset();
    const tab = openTab(t, { values });
    const { fetch } = globalThis;
    const expired = new Set();

    t.mock.method(globalThis, 'fetch', async (url, init) => {
      const isExpired = [...expired].some((token) => init?.headers?.Authorization === `Bearer ${token}`);
      return isExpired && !/verify|login/.test(url) ? json(401, { message: 'message:login-required' }) : await fetch(url, init);
    });

    for (const [key, value] of Object.entries(saved)) localStorage.setItem(toStorageKey(key), JSON.stringify(value));
    if (lastAccount) localStorage.setItem('login-account', lastAccount);
    await tab.load('/');
    const follow = async () => tab.page.sentTo && (await tab.follow());
    await follow();

    return {
      requests: tab.requests,
      expired,
      settle: tab.settle,
      login: async (account, isAutoLoginEnabled) => {
        const result = await tab.page.main.login({ account, password: 'secret', isAutoLoginEnabled });
        await follow();
        return result;
      },
      logout: async () => {
        await tab.page.main.logout();
        await follow();
      },
      changeServer: (environment) => tab.page.main.changeEnvironment(environment),
      read: () => tab.page.main.fetchFriends({ userId: 'me' }),
      refresh: () => tab.reload(),
      receiveToken: async (token) => void tab.receive('tokenUpdate', { token }),
      disk: () => Object.fromEntries(localStorage.values),
      isInside: () => tab.page.pathname === '/' && !tab.page.sentTo,
      reopen: async () => await PLATFORMS.web(t, { values: new Map(localStorage.values) }),
    };
  },
};

for (const [platform, open] of Object.entries(PLATFORMS)) {
  const start = async (t, options) => {
    const wrap = (app) => ({
      ...app,
      // Answers the oldest request that still waits.
      answer: async (status, body) => {
        const request = app.requests.find((entry) => !entry.isAnswered);
        request.isAnswered = true;

        if (status instanceof Error) request.reject(status);
        else request.resolve(json(status, body));

        await app.settle();
      },
      waiting: () => app.requests.filter((entry) => !entry.isAnswered).map(({ pathname, body }) => [pathname, body.token ?? body.account]),
      isOnDisk: (token) => JSON.stringify(app.disk()).includes(token),
      reopen: async () => {
        const next = wrap(await app.reopen());
        await next.settle();
        return next;
      },
    });

    const app = wrap(await open(t, options));
    await app.settle();
    return app;
  };

  const logIn = async (t, isAutoLoginEnabled) => {
    const app = await start(t);
    void app.login('ann', isAutoLoginEnabled);
    await app.settle();
    await app.answer(...accept('first'));

    // The web version goes to the home page, which checks the login again.
    if (app.waiting().length) await app.answer(...accept('first'));

    assert.equal(app.isInside(), true);
    return app;
  };

  test(`${platform}: Main Service is not told about the choice`, async (t) => {
    const app = await logIn(t, true);
    assert.deepEqual(Object.keys(app.requests[0].body).sort(), ['account', 'password', 'version']);
  });

  test(`${platform}: with the choice, the next time begins inside`, async (t) => {
    const app = await logIn(t, true);
    assert.equal(app.isOnDisk('first'), true);
    const next = await app.reopen();
    assert.deepEqual(next.waiting(), [['/token/verify', 'first']]);
    await next.answer(...accept('second'));
    assert.deepEqual([next.isInside(), next.isOnDisk('second')], [true, true]);
  });

  test(`${platform}: without the choice, the login is on no disk and the next time begins with the login page`, async (t) => {
    const app = await logIn(t, false);
    assert.equal(app.isOnDisk('first'), false);
    const next = await app.reopen();
    assert.deepEqual([next.waiting(), next.isInside()], [[], false]);
  });

  for (const isAutoLoginEnabled of [true, false]) {
    const name = `${platform}, ${isAutoLoginEnabled ? 'with' : 'without'} the choice`;

    test(`${name}: loading the page again keeps the login`, async (t) => {
      const app = await logIn(t, isAutoLoginEnabled);
      await app.refresh();
      if (app.waiting().length) await app.answer(...accept('first'));
      assert.deepEqual([app.isInside(), (await app.read()).ok], [true, true]);
    });

    test(`${name}: a renewed login is where the one before it was`, async (t) => {
      const app = await logIn(t, isAutoLoginEnabled);
      app.expired.add('first');
      const reading = app.read();
      await app.settle();
      assert.deepEqual(app.waiting(), [['/token/verify', 'first']]);
      await app.answer(...accept('second'));
      assert.deepEqual([(await reading).ok, app.isOnDisk('second'), app.isOnDisk('first')], [true, isAutoLoginEnabled, false]);
      await app.receiveToken('third');
      assert.deepEqual([app.isOnDisk('third'), app.isOnDisk('second')], [isAutoLoginEnabled, false]);
      const next = await app.reopen();
      assert.deepEqual(next.waiting(), isAutoLoginEnabled ? [['/token/verify', 'third']] : []);
    });

    test(`${name}: after a logout the next time begins with the login page`, async (t) => {
      const app = await logIn(t, isAutoLoginEnabled);
      await app.logout();
      assert.deepEqual([app.isInside(), app.waiting(), app.isOnDisk('first')], [false, [], false]);
      const next = await app.reopen();
      assert.deepEqual([next.waiting(), next.isInside()], [[], false]);
    });

    test(`${name}: a change of the server ends the login`, async (t) => {
      const app = await logIn(t, isAutoLoginEnabled);
      await app.changeServer('dev');
      await app.settle();
      assert.equal(app.isOnDisk('first'), false);
      const next = await app.reopen();
      assert.deepEqual(next.waiting(), []);
    });
  }

  test(`${platform}: a login without the choice takes the place of one with it`, async (t) => {
    const app = await logIn(t, true);
    const next = await app.reopen();
    await next.answer(NO_ANSWER);
    assert.deepEqual([next.isInside(), next.isOnDisk('first')], [false, true]);
    void next.login('ben', false);
    await next.settle();
    await next.answer(...accept('ben-token'));
    assert.deepEqual([next.isOnDisk('first'), next.isOnDisk('ben-token')], [false, false]);
  });

  // Older versions saved every login, whatever the user had chosen.
  for (const [name, lastAccount, accounts, isKept] of [
    ['who had made the choice', 'ann', ACCOUNTS, true],
    ['who had not made it', 'ben', ACCOUNTS, false],
    ['whose account is not remembered', 'cat', ACCOUNTS, false],
    ['who is not known', null, ACCOUNTS, false],
    ['without any remembered account', 'ann', {}, false],
  ]) {
    test(`${platform}: the login that an older version saved for a user ${name} is ${isKept ? 'used' : 'removed'}`, async (t) => {
      const app = await start(t, { saved: { token: 'old-login', accounts }, lastAccount });
      assert.deepEqual([app.waiting(), app.isOnDisk('old-login')], [isKept ? [['/token/verify', 'old-login']] : [], isKept]);
      if (isKept) await app.answer(...accept('renewed'));
      assert.deepEqual([app.isInside(), app.isOnDisk('old-login')], [isKept, false]);
      const next = await app.reopen();
      assert.deepEqual(next.waiting(), isKept ? [['/token/verify', 'renewed']] : []);
    });
  }

  test(`${platform}: a login that an older version saved after this one decides`, async (t) => {
    const app = await start(t, { saved: { token: 'old-login', autoLoginToken: 'before', accounts: ACCOUNTS }, lastAccount: 'ben' });
    assert.deepEqual([app.waiting(), app.isOnDisk('old-login'), app.isOnDisk('before')], [[], false, false]);
  });
}

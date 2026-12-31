// An answer about a login can come after the user has logged out, logged in as somebody else or changed the server. What the user did last counts.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { json } from './api-stubs.mjs';
import { startApp } from './main-process-stubs.mjs';
import { NO_ANSWER, openTab } from './web-page-stubs.mjs';

const LOGIN_PATHS = ['/token/verify', '/account/login'];
const accept = (token) => [200, { message: 'success', data: { token } }];
const refuse = (message, status = 401) => [status, { message }];

const ANSWERS = {
  'accepted': accept('late'),
  'refused': refuse('message:account-or-password-error', 400),
  'refused as suspended': refuse('message:account-suspended', 403),
  'refused for its version': refuse('message:version-too-low', 400),
  'not answered': [NO_ANSWER],
};

// Both versions of the App with the same few things to do and to look at. Every request about a login waits until the test answers it, and `expired` tokens are refused everywhere else.
const PLATFORMS = {
  desktop: async (t, isAutoLoginEnabled) => {
    const requests = [];
    const expired = new Set();

    const fetch = async (url, init) => {
      const { origin, pathname } = new URL(url, 'https://api.example');
      if (LOGIN_PATHS.includes(pathname)) return await new Promise((resolve, reject) => requests.push({ origin, pathname, body: JSON.parse(init.body), resolve, reject }));
      return [...expired].some((token) => init?.headers?.Authorization === `Bearer ${token}`) ? json(401, { message: 'message:login-required' }) : json(200, { message: 'ok', data: [] });
    };

    const app = await startApp(t, { isLoggedIn: false, fetch });

    return {
      requests,
      expired,
      settle: app.settle,
      login: (account) => app.loginByHand({ account, password: 'secret', isAutoLoginEnabled }),
      logout: () => app.logout(),
      changeServer: async (environment) => {
        app.ipc.emit('change-environment', {}, environment);
        await app.settle();
      },
      read: () => app.invoke('fetch-friends', { userId: 'me' }),
      token: app.heldToken,
      goInside: async () => {},
      isInside: () => app.mainWindow.isShown && !app.authWindow.isShown,
      shown: () => Object.keys(app.popups()),
    };
  },
  web: async (t, isAutoLoginEnabled) => {
    const tab = openTab(t);
    const { fetch } = globalThis;
    const expired = new Set();

    t.mock.method(globalThis, 'fetch', async (url, init) => {
      const isExpired = [...expired].some((entry) => init?.headers?.Authorization === `Bearer ${entry}`);
      return isExpired && !LOGIN_PATHS.includes(new URL(url).pathname) ? json(401, { message: 'message:login-required' }) : await fetch(url, init);
    });

    await tab.load('/auth');

    return {
      requests: tab.requests,
      expired,
      settle: tab.settle,
      login: (account) => tab.page.main.login({ account, password: 'secret', isAutoLoginEnabled }),
      logout: async () => {
        await tab.page.main.logout();
        await tab.follow();
      },
      changeServer: (environment) => tab.page.main.changeEnvironment(environment),
      read: () => tab.page.main.fetchFriends({ userId: 'me' }),
      token: tab.heldToken,
      // The home page checks the login again.
      goInside: async (answer) => {
        await tab.follow();
        await answer();
      },
      // A login by hand sends the login page to the home page.
      isInside: () => tab.page.sentTo === '/' || (tab.page.pathname === '/' && tab.page.sentTo === null),
      shown: () => tab.page.shown.map(([type]) => type),
    };
  },
};

// Where the login is kept depends on the choice to log in automatically, and what happens to late answers does not.
const CASES = Object.entries(PLATFORMS).flatMap(([name, open]) => [
  [`${name}, logged in automatically`, open, true],
  [`${name}, not logged in automatically`, open, false],
]);

for (const [platform, open, isAutoLoginEnabled] of CASES) {
  const start = async (t) => {
    const app = await open(t, isAutoLoginEnabled);
    await app.settle();

    return {
      ...app,
      answer: async (request, status, body) => {
        if (status instanceof Error) request.reject(status);
        else request.resolve(json(status, body));

        await app.settle();
      },
    };
  };

  // Logs in by hand and lets the login run out, so that the next read asks for a new one.
  const startWithExpiredLogin = async (t) => {
    const app = await start(t);
    void app.login('ann');
    await app.settle();
    await app.answer(app.requests[0], ...accept('first'));
    await app.goInside(() => app.answer(app.requests.at(-1), ...accept('first')));
    assert.equal(app.isInside(), true);
    app.expired.add('first');
    const reading = app.read();
    await app.settle();
    const renewal = app.requests.at(-1);
    assert.deepEqual([renewal.pathname, renewal.body.token], ['/token/verify', 'first']);
    return { ...app, reading, renewal };
  };

  for (const [name, answer] of Object.entries(ANSWERS)) {
    test(`${platform}: a login ${name} after the server was changed does nothing`, async (t) => {
      const app = await start(t);
      const login = app.login('ann');
      await app.settle();
      await app.changeServer('dev');
      await app.answer(app.requests[0], ...answer);
      assert.deepEqual([app.token(), app.isInside(), app.shown()], ['', false, []]);

      // The form shows nothing for this one, as the main process takes care of it.
      assert.deepEqual(await login, { ok: false, error: { status: 401, message: 'message:login-required' } });
    });
  }

  test(`${platform}: changing the server and back also ends the login that was on its way`, async (t) => {
    const app = await start(t);
    void app.login('ann');
    await app.settle();
    await app.changeServer('dev');
    await app.changeServer('prod');
    await app.answer(app.requests[0], ...accept('late'));
    assert.deepEqual([app.token(), app.isInside()], ['', false]);
  });

  test(`${platform}: the login after a change of the server counts, whichever is answered first`, async (t) => {
    for (const isOldFirst of [true, false]) {
      const app = await start(t);
      void app.login('ann');
      await app.settle();
      await app.changeServer('dev');
      void app.login('ann');
      await app.settle();
      const [old, next] = app.requests;
      assert.notEqual(old.origin, next.origin);
      const answers = [() => app.answer(old, ...accept('late')), () => app.answer(next, ...accept('new'))];
      for (const answer of isOldFirst ? answers : answers.reverse()) await answer();
      assert.deepEqual([app.token(), app.isInside()], ['new', true]);
      t.mock.timers.reset();
    }
  });

  test(`${platform}: choosing the server that is there already leaves the login alone`, async (t) => {
    const app = await start(t);
    void app.login('ann');
    await app.settle();
    await app.changeServer('prod');
    await app.answer(app.requests[0], ...accept('ann'));
    assert.deepEqual([app.token(), app.isInside()], ['ann', true]);
  });

  test(`${platform}: a login that ran out is renewed, and the read is sent again`, async (t) => {
    const app = await startWithExpiredLogin(t);
    await app.answer(app.renewal, ...accept('renewed'));
    assert.deepEqual([app.token(), app.isInside(), (await app.reading).ok], ['renewed', true, true]);
  });

  for (const [name, answer] of [
    ['accepted', accept('renewed')],
    ['refused', refuse('message:login-required')],
    ['not answered', [NO_ANSWER]],
  ]) {
    test(`${platform}: a renewal that is ${name} after the user logged out does not bring the login back`, async (t) => {
      const app = await startWithExpiredLogin(t);
      await app.logout();
      await app.answer(app.renewal, ...answer);
      assert.deepEqual([app.token(), app.isInside(), app.shown()], ['', false, []]);
      assert.equal((await app.reading).ok, false);
    });

    test(`${platform}: a renewal that is ${name} after a login as somebody else leaves that one alone`, async (t) => {
      const app = await startWithExpiredLogin(t);
      await app.logout();
      void app.login('ben');
      await app.settle();
      await app.answer(app.requests.at(-1), ...accept('ben'));
      await app.answer(app.renewal, ...answer);
      assert.deepEqual([app.token(), app.isInside(), app.shown()], ['ben', true, []]);
    });
  }
}

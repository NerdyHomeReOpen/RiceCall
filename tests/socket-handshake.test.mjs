// Every connection, also one that Socket.IO begins again by itself, brings the newest login and the version of the App in the auth field.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { SOCKET_RECONNECT_DELAY_MS, startApp } from './main-process-stubs.mjs';
import { openTab } from './web-page-stubs.mjs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const withToken = (token) => ({ query: undefined, auth: { token, version } });
const accept = (token) => [200, { message: 'success', data: { token } }];

// The user is logged in with the token `first`.
const VERSIONS = {
  desktop: async (t) => {
    const app = await startApp(t, { token: 'first', fetch: async () => Response.json({ message: 'success', data: { token: 'renewed' } }) });

    return {
      handshakes: app.handshakes,
      receive: app.receive,
      renew: app.renewToken,
      reconnect: async () => {
        app.breakConnection();
        await app.wait(SOCKET_RECONNECT_DELAY_MS);
      },
    };
  },
  web: async (t) => {
    const tab = openTab(t, { token: 'kept' });
    const page = await tab.load('/');
    await tab.answer(...accept('first'));

    return {
      handshakes: tab.handshakes,
      receive: tab.receive,
      renew: async () => {
        const renewal = page.main.renewToken();
        await tab.answer(...accept('renewed'));
        await renewal;
      },
      reconnect: async () => tab.breakConnection(),
    };
  },
};

for (const [name, open] of Object.entries(VERSIONS)) {
  test(`${name}: a login connects with its token and the version, and without a query`, async (t) => {
    const { handshakes } = await open(t);
    assert.deepEqual(handshakes, [withToken('first')]);
  });

  test(`${name}: a connection that begins again brings the newest token`, async (t) => {
    const { handshakes, receive, renew, reconnect } = await open(t);
    await reconnect();
    assert.deepEqual(handshakes.at(-1), withToken('first'));
    receive('tokenUpdate', { token: 'updated' });
    await reconnect();
    assert.deepEqual(handshakes.at(-1), withToken('updated'));
    await renew();
    await reconnect();
    assert.deepEqual(handshakes.at(-1), withToken('renewed'));
    assert.equal(handshakes.length, 4);
  });
}

// The page follows an invitation link once its user is there and connected.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, calls, draw, getDefaultServer, getDefaultUser, store, tell } from './window-stubs.mjs';

const { useDeepLink } = await import('@/hooks/useDeepLink');
const GROUPS = [getDefaultServer({ serverId: 'group', displayId: '20000001' }), getDefaultServer({ serverId: 'other', displayId: '20000002' })];
const ME = getDefaultUser({ userId: 'me' });
const change = (...list) => act(async () => list.forEach((action) => store.dispatch(action)));

// Opens the page with the link that waits in the main process.
async function open(t, { user = ME, isConnected = true, link = null } = {}) {
  let waiting = link;
  const entered = [];

  Object.assign(window.ipcRenderer, {
    takeDeepLink: () => {
      const taken = waiting;
      waiting = null;
      return taken;
    },
    searchServer: async ({ query }) => ({ ok: true, data: GROUPS.filter(({ displayId }) => displayId === query) }),
    serverSelect: ({ serverId }) => void entered.push(serverId),
  });

  store.dispatch(actions.setUser(user));
  store.dispatch(actions.setIsSocketConnected(isConnected));
  const Page = () => useDeepLink() ?? null;
  await draw(t, createElement(Page));

  return {
    entered,
    receive: async (serverDisplayId) => {
      waiting = serverDisplayId;
      await tell('deep-link-waiting');
    },
  };
}

test('a link that came before the page leads to its group', async (t) => {
  const page = await open(t, { link: '20000001' });
  assert.deepEqual(page.entered, ['group']);
});

test('a link that comes to the open page leads to its group', async (t) => {
  const page = await open(t);
  assert.deepEqual(page.entered, []);
  await page.receive('20000001');
  assert.deepEqual(page.entered, ['group']);
});

for (const [name, options, getReady] of [
  ['the connection', { isConnected: false }, [actions.setIsSocketConnected(true)]],
  ['the login', { user: getDefaultUser(), isConnected: true }, [actions.setUser(ME)]],
]) {
  test(`a link waits for ${name}, and the last one counts`, async (t) => {
    const page = await open(t, options);
    await page.receive('20000001');
    await page.receive('20000002');
    assert.deepEqual(page.entered, []);
    await change(...getReady);
    assert.deepEqual(page.entered, ['other']);
  });
}

test('a link to a group that does not exist says so', async (t) => {
  const page = await open(t, { link: '404' });
  assert.deepEqual(page.entered, []);

  assert.deepEqual(
    calls.openedWith.map(({ message }) => message),
    ['message:server-not-found'],
  );
});

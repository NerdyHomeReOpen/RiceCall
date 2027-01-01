// The state that the user has chosen stays theirs after Main Service has set another one, as it does on every connection.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, calls, draw, getDefaultUser, store } from './window-stubs.mjs';

let isIdling = false;

globalThis.actionScannerStub = () => ({ isIdling });

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/ActionScanner' ? { url: 'provider:scanner', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) =>
    url === 'provider:scanner' ? { format: 'module', source: 'export const useActionScanner = () => globalThis.actionScannerStub();', shortCircuit: true } : nextLoad(url, context),
});

const { default: Header } = await import('@/components/layout/header');

const sent = () =>
  calls.sent
    .splice(0)
    .filter(([event]) => event === 'editUser')
    .map(([, { update }]) => update.status);

const setStatus = (status) => act(async () => void store.dispatch(actions.updateUser({ status })));

async function open(t) {
  isIdling = false;
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me', name: 'Me', status: 'online' })));
  const page = await draw(t, createElement(Header, { selectedTab: 'home', onTabSelect: () => {} }));

  return {
    ...page,
    choose: async (status) => {
      await page.click(page.all((node) => node.attributes.datatype === store.getState().user.data.status)[0]);
      await page.click(page.all((node) => node.attributes.datatype === status).at(-1));
      const asked = sent();
      await setStatus(status);
      return asked;
    },
  };
}

for (const status of ['dnd', 'gn', 'idle']) {
  test(`${status} that was chosen is sent again after a new connection`, async (t) => {
    const page = await open(t);
    assert.deepEqual(await page.choose(status), [status]);
    assert.deepEqual(sent(), []);
    await setStatus('online');
    assert.deepEqual(sent(), [status]);
    await setStatus(status);
    assert.deepEqual(sent(), []);
  });
}

test('after "online" was chosen again, the state is not changed any more', async (t) => {
  const page = await open(t);
  await page.choose('dnd');
  assert.deepEqual(await page.choose('online'), ['online']);
  await setStatus('online');
  assert.deepEqual(sent(), []);
});

test('somebody who has chosen nothing becomes idle and online by themselves', async (t) => {
  await open(t);
  isIdling = true;
  await setStatus('dnd');
  assert.deepEqual(sent(), ['idle']);
  isIdling = false;
  await setStatus('idle');
  assert.deepEqual(sent(), ['online']);
});

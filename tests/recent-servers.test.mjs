// The groups that the user was in lately, on the home page, and the way to take one off that list.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, calls, draw, getDefaultServer, getDefaultUser, store } from './window-stubs.mjs';

const LOADING = 'export const useLoading = () => ({ getIsLoading: () => false, loadServer() {} });';

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/Loading' ? { url: 'provider:loading', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'provider:loading' ? { format: 'module', source: LOADING, shortCircuit: true } : nextLoad(url, context)),
});

const { default: HomePagePersonalExclusive } = await import('@/components/views/pages/home/HomePagePersonalExclusive');

test('a group is taken off the recent ones only, and only there', async (t) => {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  const { properties } = getDefaultServer();
  store.dispatch(actions.setServers([getDefaultServer({ serverId: 'server', name: 'Group', properties: { ...properties, isRecent: true, isFavorite: true, serverPermissionLevel: 2 } })]));
  const page = await draw(t, createElement(HomePagePersonalExclusive));
  const cards = () => page.withText('Group');
  const canRemove = [];

  for (let i = 0; i < 3; i++) {
    await page.rightClick(cards()[i]);
    canRemove.push(page.withText('remove-server-from-list').length === 1);
  }

  assert.deepEqual(canRemove, [true, false, false]);
  await page.rightClick(cards()[0]);
  await page.click('remove-server-from-list');
  assert.deepEqual(calls.sent, [['removeRecentServer', { serverId: 'server' }]]);
  await act(async () => void store.dispatch(actions.updateServers([{ serverId: 'server', update: { properties: { isRecent: false } } }])));
  assert.equal(cards().length, 2);
});

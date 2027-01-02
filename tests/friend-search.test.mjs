// The lists show the note of a friend before the name, so a search finds both.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { createElement } from 'react';

import { actions, draw, getDefaultServer, getDefaultUser, openWindow, store, textOf } from './window-stubs.mjs';

// The loading box needs the page around it.
registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/Loading' ? { url: 'provider:loading', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) =>
    url === 'provider:loading' ? { format: 'module', source: 'export const useLoading = () => ({ getIsLoading: () => false, loadServer: () => {} });', shortCircuit: true } : nextLoad(url, context),
});

const { default: FriendPageSidebar } = await import('@/components/views/pages/friend/FriendPageSidebar');
const { RelationStatus } = await import('@/types');

const friend = (name, note = '') => ({
  ...getDefaultUser({ userId: name, name, status: 'online' }),
  currentServerId: null,
  properties: { relationStatus: RelationStatus.Friend, isBlocked: false, note, friendGroupId: null, lastMessageAt: 1 },
});

const FRIENDS = [friend('Ann'), friend('Ben', 'Anton'), friend('Cid', 'Boss')];
const getName = ({ name }) => name;
const openFriendPage = (t) => draw(t, createElement(FriendPageSidebar));

async function openRecentTab(t) {
  const page = await openFriendPage(t);
  await page.click(page.all((node) => node.attributes.class?.split(' ').includes('friend-tab'))[1]);
  return page;
}

for (const [place, open, findList] of [
  ['the friend page', openFriendPage, (page) => page.all((node) => node.attributes.class?.includes('overflow-y-auto'))[0]],
  ['the recent ones', openRecentTab, (page) => page.all((node) => node.attributes['data-list'] === 'recent')[0]],
  [
    'the invitation to a group',
    (t) => openWindow(t, 'inviteFriend', { server: getDefaultServer({ serverId: 'server' }) }),
    (page) => page.all((node) => node.attributes['data-list'] === 'friends')[0],
  ],
]) {
  test(`${place}: a search finds the name and the note, in capitals or not`, async (t) => {
    store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
    store.dispatch(actions.setFriends(FRIENDS));
    const page = await open(t);

    for (const [query, found] of [
      ['', ['Ann', 'Ben', 'Cid']],
      ['ann', ['Ann']],
      ['ANT', ['Ben']],
      ['boss', ['Cid']],
      ['n', ['Ann', 'Ben']],
      ['cid', ['Cid']],
      ['nobody', []],
    ]) {
      await page.write('query', query);
      const isShown = ({ name, properties }) => textOf(findList(page)).includes(properties.note || name);
      assert.deepEqual(FRIENDS.filter(isShown).map(getName), found, query);
    }
  });
}

// Every level icon says the same when the pointer rests on it, wherever it is.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement, Fragment } from 'react';

import { document } from './dom-stubs.mjs';
import { actions, calls, draw, getDefaultServer, getDefaultUser, openWindow, store, textOf } from './window-stubs.mjs';

const CONTEXT = 'const noop = () => {}; const context = new Proxy({}, { get: () => noop });';

// What these do does not matter here.
const STUBS = {
  '@/providers/LocateMe': 'const noop = () => {}; export const useLocateMeContext = () => ({ pendingItem: null, locate: noop, locateMe: noop });',
  '@/providers/WebRTC': `${CONTEXT} export const useWebRTC = () => context;`,
  '@/providers/Loading': `${CONTEXT} export const useLoading = () => context;`,
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `level-stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('level-stub:') ? { format: 'module', source: STUBS[url.slice('level-stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

globalThis.MutationObserver = class {
  observe = () => {};
  disconnect = () => {};
};

globalThis.getComputedStyle = () => ({ pointerEvents: 'auto' });

const { default: Tooltip } = await import('@/components/ui/tooltip');
const { default: FriendPageHeader } = await import('@/components/views/pages/friend/FriendPageHeader');
const { default: FriendTab } = await import('@/components/views/pages/friend/FriendTab');
const { default: UserTab } = await import('@/components/views/pages/server/UserTab');
const { default: UserInfoCard } = await import('@/components/features/user-info-card');
const { getDefaultChannel } = await import('@/utils/default');
const { RelationStatus } = await import('@/types');
const LEVEL = { level: 12, xp: 40, requiredXp: 100 };
const TIP = 'level: 12, xp: 40, required-xp: 60';
const person = (data) => getDefaultUser({ userId: 'other', name: 'Other', ...LEVEL, ...data });
const member = (data) => ({ ...person(data), properties: { nickname: null, contribution: 0, effectivePermissionLevel: 2 } });
const friend = { ...person(), properties: { note: '', friendGroupId: null, relationStatus: RelationStatus.Friend, isBlocked: false } };
const card = (vip) => createElement(UserInfoCard, { x: 0, y: 0, direction: 'right-bottom', member: member({ vip }) });
const userRow = createElement(UserTab, { member: member(), channel: getDefaultChannel({ channelId: 'channel' }), isPasswordNeeded: false });
const NO_LISTS = { recentServers: [], joinedServers: [], favoriteServers: [] };

const PLACES = {
  'the own level on the page of friends': (t) => draw(t, createElement(FriendPageHeader)),
  'the profile': (t) => openWindow(t, 'userInfo', { target: person(), targetServers: NO_LISTS }),
  'the card of a user': (t) => draw(t, card(0)),
  'the card of a VIP': (t) => draw(t, card(3)),
  'the list of friends': (t) => draw(t, createElement(FriendTab, { friend })),
  'a user in a channel': (t) => draw(t, userRow),
  'a private chat': (t) => openWindow(t, 'directMessage', { target: person() }),
};

const levelIcons = (page) => page.all((node) => node.attributes.class?.includes('/usergrade.png'));

test.beforeEach(() => {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me', ...LEVEL })));
  store.dispatch(actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));
});

for (const [name, open] of Object.entries(PLACES)) {
  test(`${name}: the level icon has the tip`, async (t) => {
    const icons = levelIcons(await open(t));

    assert.deepEqual(
      icons.map((icon) => [icon.attributes['data-tooltip'], icon.attributes['aria-label']]),
      [[TIP, TIP]],
    );
  });
}

test('the tip has the new numbers after a level up', async (t) => {
  const page = await draw(t, createElement(FriendPageHeader));
  await act(async () => store.dispatch(actions.setUser(getDefaultUser({ userId: 'me', level: 13, xp: 0, requiredXp: 200 }))));
  assert.equal(levelIcons(page)[0].attributes['data-tooltip'], 'level: 13, xp: 0, required-xp: 200');
});

test('the card of a user stays open below the tip of the level icon in the row', async (t) => {
  const page = await draw(t, createElement(Fragment, null, userRow, createElement(Tooltip)));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const [icon] = levelIcons(page);
  const cards = () => page.all((node) => node.attributes.class?.includes('user-info-card-container') && node.attributes.class.includes('w-[275px]'));
  const tips = () => page.all((node) => node.attributes.role === 'tooltip').map(textOf);

  const tell = (type, details) =>
    act(async () => document.listeners.filter((entry) => entry.type === type).forEach(({ listener }) => listener({ type, target: icon, buttons: 0, relatedTarget: null, ...details })));

  const move = async (clientX) => {
    for (const type of ['pointerover', 'pointermove', 'mousemove']) await tell(type, { clientX, clientY: 10, pointerType: 'mouse' });
  };

  await act(async () => icon.dispatch('mouseover'));
  await move(100);
  await act(async () => t.mock.timers.tick(200));
  assert.deepEqual([cards().length, tips()], [1, []]);
  const [opened] = cards();
  await act(async () => t.mock.timers.tick(300));
  assert.deepEqual([cards(), tips()], [[opened], [TIP]]);
  await move(103);
  await act(async () => t.mock.timers.tick(1_000));
  assert.deepEqual([cards(), tips()], [[opened], [TIP]]);
});

test('a double click on the level icon of a user still opens the private chat', async (t) => {
  const page = await draw(t, userRow);
  await page.doubleClick(levelIcons(page)[0]);
  assert.deepEqual(calls.opened, ['directMessage']);
});

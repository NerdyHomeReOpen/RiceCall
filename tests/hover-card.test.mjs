// The card that opens over a member or a badge goes away together with them, also while the mouse does not move.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, draw, getDefaultServer, getDefaultUser, store } from './window-stubs.mjs';

const CONTEXT = 'const noop = () => {}; const context = new Proxy({}, { get: () => noop });';

// What these do does not matter here.
const STUBS = {
  '@/providers/LocateMe': 'const noop = () => {}; export const useLocateMeContext = () => ({ pendingItem: null, locate: noop, locateMe: noop });',
  '@/providers/WebRTC': `${CONTEXT} export const useWebRTC = () => context;`,
  '@/providers/Loading': `${CONTEXT} export const useLoading = () => context;`,
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `hover-stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('hover-stub:') ? { format: 'module', source: STUBS[url.slice('hover-stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

const { default: BadgeItem } = await import('@/components/features/badge-item');
const { default: QueueMemberTab } = await import('@/components/views/pages/server/QueueMemberTab');
const { default: UserTab } = await import('@/components/views/pages/server/UserTab');
const { getDefaultChannel } = await import('@/utils/default');
const { useSyncExternalStore } = await import('react');
const member = { ...getDefaultUser({ userId: 'other', name: 'Other', signature: 'about me' }), properties: { nickname: null, contribution: 0, effectivePermissionLevel: 2 } };
const badge = { badgeId: 'badge', name: 'about me', description: '', iconUrl: '/badge.png', properties: { displayNickname: '', order: 0, showEndsAt: 0 } };

const ROWS = {
  'a member in a channel': createElement(UserTab, { member, channel: getDefaultChannel({ channelId: 'channel' }), isPasswordNeeded: false }),
  'a member in the queue': createElement(QueueMemberTab, { queueMemberId: 'other' }),
  'a badge': createElement(BadgeItem, { badge, position: 'left-bottom', direction: 'right-bottom' }),
};

async function open(t, row) {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));
  store.dispatch(actions.setOnlineMembers([member]));
  store.dispatch(actions.setQueueMembers([{ userId: 'other', position: 1, leftTime: 0 }]));
  let isThere = true;
  let tellPage;

  const List = () =>
    useSyncExternalStore(
      (listener) => ((tellPage = listener), () => {}),
      () => isThere,
    ) && row;

  const page = await draw(t, createElement(List));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const [element] = page.all((node) => node.attributes.class?.includes('user-info-card-container') || node.attributes.alt === 'badge_icon');

  return {
    enter: () => act(async () => element.dispatch('mouseover')),
    wait: () => act(async () => t.mock.timers.tick(200)),
    hasCard: () => page.text().includes('about me'),
    leave: () =>
      act(async () => {
        isThere = false;
        tellPage();
      }),
  };
}

for (const [name, row] of Object.entries(ROWS)) {
  test(`${name}: the card closes when the row goes away`, async (t) => {
    const page = await open(t, row);
    await page.enter();
    await page.wait();
    assert.equal(page.hasCard(), true);
    await page.leave();
    assert.equal(page.hasCard(), false);
  });

  test(`${name}: no card opens for a row that went away before`, async (t) => {
    const page = await open(t, row);
    await page.enter();
    await page.leave();
    await page.wait();
    assert.equal(page.hasCard(), false);
  });
}

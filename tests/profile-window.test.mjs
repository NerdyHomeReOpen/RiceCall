import assert from 'node:assert/strict';
import { test } from 'node:test';

import { actions, calls, getDefaultUser, openWindow, store, textOf } from './window-stubs.mjs';

const badge = (order) => ({ badgeId: `badge-${order}`, name: 'badge', description: '', iconUrl: `/badge-${order}.png`, properties: { displayNickname: '', order, showEndsAt: 0 } });
const badges = (count) => Array.from({ length: count }, (_, i) => badge(i));
const NO_LISTS = { recentServers: [], joinedServers: [], favoriteServers: [] };
const friend = { ...getDefaultUser({ userId: 'friend' }), properties: { note: '', friendGroupId: null, relationStatus: 2, isBlocked: false } };

store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
store.dispatch(actions.setFriends([friend]));

async function openProfile(t, userId, data = {}) {
  const window = await openWindow(t, 'userInfo', { target: getDefaultUser({ userId, name: 'Somebody', ...data }), targetServers: NO_LISTS });
  const pageButton = (label) => window.all((node) => node.nodeName === 'BUTTON' && node.attributes['aria-label'] === label)[0];

  return {
    ...window,
    has: (label) => window.withText(label).length > 0,
    badges: () => window.all((node) => node.attributes.alt === 'badge_icon').map((node) => node.attributes.src),
    previous: () => pageButton('previous'),
    next: () => pageButton('next'),
    tab: (label) => window.all((node) => node.attributes.role === 'tab' && textOf(node) === label)[0],
    selectedTab: () => window.all((node) => node.attributes['aria-selected'] === 'true').map(textOf),
  };
}

const isDisabled = (node) => node.disabled === true || 'disabled' in node.attributes;

for (const [who, userId, footer] of [
  ['yourself', 'me', { 'apply-friend': false, 'chat': false, 'close': true }],
  ['a friend', 'friend', { 'apply-friend': false, 'chat': true, 'close': true }],
  ['a stranger', 'stranger', { 'apply-friend': true, 'chat': true, 'close': true }],
]) {
  test(`the profile of ${who} has the buttons for them, and one that closes it`, async (t) => {
    const profile = await openProfile(t, userId);
    assert.deepEqual(Object.fromEntries(Object.keys(footer).map((label) => [label, profile.has(label)])), footer);
    await profile.click('close');
    assert.deepEqual(calls.closed, ['userInfo']);
  });
}

test('the page with the songs is there, but nobody can open it', async (t) => {
  const profile = await openProfile(t, 'stranger');
  assert.deepEqual(profile.selectedTab(), ['about-me']);
  assert.ok(isDisabled(profile.tab('songs')));
  await profile.click(profile.tab('servers'));
  assert.deepEqual(profile.selectedTab(), ['servers']);
});

test('the pages of a profile wait while its owner edits it', async (t) => {
  const profile = await openProfile(t, 'me');
  await profile.click('edit-profile');

  assert.deepEqual(
    ['about-me', 'servers', 'songs'].map((label) => isDisabled(profile.tab(label))),
    [true, true, true],
  );
});

for (const count of [0, 5, 13]) {
  test(`${count} badges fit into the row, so there is nothing to turn`, async (t) => {
    const profile = await openProfile(t, 'stranger', { badges: badges(count) });
    assert.equal(profile.badges().length, count);
    assert.deepEqual([profile.previous(), profile.next()], [undefined, undefined]);
  });
}

test('more badges than the row has room for are on further pages', async (t) => {
  const profile = await openProfile(t, 'stranger', { badges: badges(30) });

  const page = (from, to) =>
    badges(30)
      .slice(from, to)
      .map(({ iconUrl }) => iconUrl);

  assert.deepEqual(profile.badges(), page(0, 13));
  assert.deepEqual([isDisabled(profile.previous()), isDisabled(profile.next())], [true, false]);
  await profile.click(profile.next());
  assert.deepEqual(profile.badges(), page(13, 26));
  assert.deepEqual([isDisabled(profile.previous()), isDisabled(profile.next())], [false, false]);
  await profile.click(profile.next());
  assert.deepEqual(profile.badges(), page(26, 30));
  assert.deepEqual([isDisabled(profile.previous()), isDisabled(profile.next())], [false, true]);
  await profile.click(profile.previous());
  assert.deepEqual(profile.badges(), page(13, 26));
});

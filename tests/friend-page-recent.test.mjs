import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, calls, draw, getDefaultServer, getDefaultUser, store, textOf } from './window-stubs.mjs';

// The loading box needs the page around it.
registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/Loading' ? { url: 'provider:loading', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) =>
    url === 'provider:loading' ? { format: 'module', source: 'export const useLoading = () => ({ getIsLoading: () => false, loadServer: () => {} });', shortCircuit: true } : nextLoad(url, context),
});

const { default: FriendPageSidebar } = await import('@/components/views/pages/friend/FriendPageSidebar');
const { RelationStatus } = await import('@/types');
const NAMES = ['friend-verification', 'system-message', 'stranger-greetings'];

// `friends` are the people whom the user knows, and `applications` when others have asked to be friends.
async function openRecentTab(t, { friends = [], applications = [] } = {}) {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setFriends(friends));
  store.dispatch(actions.setFriendApplications(applications.map((sentAt, index) => ({ sentAt, description: '', sender: getDefaultUser({ userId: `applicant-${index}` }) }))));
  const page = await draw(t, createElement(FriendPageSidebar));
  const [, recentTab] = page.all((node) => node.attributes.class?.split(' ').includes('friend-tab'));
  await page.click(recentTab);
  const rows = () => page.all((node) => node.attributes['data-list'] === 'recent')[0].childNodes;
  const change = (action) => act(async () => void store.dispatch(action));
  return { ...page, change, rows, names: () => rows().map(textOf), row: (name) => rows().find((node) => textOf(node) === name) };
}

test('the recent tab has three rows, each with a picture and a name', async (t) => {
  const page = await openRecentTab(t);
  assert.deepEqual(page.names(), NAMES);
  const pictures = page.rows().map((row) => row.find((node) => node.nodeName === 'IMG').attributes.src);
  assert.deepEqual(pictures, ['/im/FriendverifyDefault.png', '/im/SysmsgDefault.png', '/im/GreetDefault.png']);
});

test('a double click on the friend verification opens its window', async (t) => {
  const page = await openRecentTab(t);
  await page.doubleClick(page.row('friend-verification'));
  assert.deepEqual(calls.opened, ['friendVerification']);
});

test('one click selects the friend verification, and another one ends that', async (t) => {
  const page = await openRecentTab(t);
  const isSelected = () => page.row('friend-verification').attributes.class.split(' ').includes('selected');
  await page.click(page.row('friend-verification'));
  assert.equal(isSelected(), true);
  await page.click(page.row('friend-verification'));
  assert.equal(isSelected(), false);
  assert.deepEqual(calls.opened, []);
});

for (const name of ['system-message', 'stranger-greetings']) {
  test(`the row "${name}" is grey and does nothing yet`, async (t) => {
    const page = await openRecentTab(t);
    const classes = () => page.row(name).attributes.class.split(' ');
    assert.ok(classes().includes('disabled'));
    await page.click(page.row(name));
    await page.doubleClick(page.row(name));
    assert.ok(!classes().includes('selected'));
    assert.deepEqual([calls.opened, calls.sent], [[], []]);
  });
}

test('the search box filters the three names too', async (t) => {
  const page = await openRecentTab(t);
  await page.write('query', 'FRIEND');
  assert.deepEqual(page.names(), ['friend-verification']);
  await page.write('query', 'nothing');
  assert.deepEqual(page.names(), []);
  await page.write('query', '');
  assert.deepEqual(page.names(), NAMES);
});

// Somebody with whom the user last wrote at that time.
const chat = (userId, lastMessageAt, { properties, ...more } = {}) => ({
  ...getDefaultUser({ userId, name: userId, status: 'online', ...more }),
  currentServerId: null,
  properties: { relationStatus: RelationStatus.Friend, isBlocked: false, note: '', friendGroupId: null, lastMessageAt, ...properties },
  ...more,
});

const nameOf = (row) => row.find((node) => node.attributes?.class?.includes('font-bold')) ?? row;
const order = (page) => page.rows().map((row) => textOf(nameOf(row)).trim());
const isGrey = (row) => !!row.find((node) => node.attributes?.class?.split(' ').includes('offline'));

test('the people are listed from the newest chat to the oldest, before what has no time, and follow every message', async (t) => {
  const page = await openRecentTab(t, { friends: [chat('Ben', 2), chat('Cid', null), chat('Ann', 3)] });
  assert.deepEqual(order(page), ['Ann', 'Ben', ...NAMES]);
  await page.change(actions.updateFriendMessageTimes([{ targetId: 'Cid', sentAt: 4 }]));
  assert.deepEqual(order(page), ['Cid', 'Ann', 'Ben', ...NAMES]);
});

test('the friend verification stands where its newest request belongs', async (t) => {
  const page = await openRecentTab(t, { friends: [chat('Ann', 30), chat('Ben', 10)], applications: [5, 20] });
  assert.deepEqual(order(page), ['Ann', 'friend-verification', 'Ben', 'system-message', 'stranger-greetings']);
  await page.change(actions.removeFriendApplications([{ senderId: 'applicant-1' }]));
  assert.deepEqual(order(page), ['Ann', 'Ben', 'friend-verification', 'system-message', 'stranger-greetings']);
});

test('a friend is shown as in the list of friends, with the note, and follows every change', async (t) => {
  const page = await openRecentTab(t, { friends: [chat('Ann', 1, { signature: 'hello', properties: { note: 'Sister' } })] });
  assert.match(textOf(page.rows()[0]), /Sister \(Ann\).*hello/);
  assert.equal(isGrey(page.rows()[0]), false);
  await page.change(actions.updateFriends([{ targetId: 'Ann', update: { name: 'Anna', status: 'offline', signature: 'bye' } }]));
  assert.match(textOf(page.rows()[0]), /Sister \(Anna\).*bye/);
  assert.equal(isGrey(page.rows()[0]), true);
});

test('the second line has the group that a friend is in', async (t) => {
  window.ipcRenderer.fetchServer = async () => ({ ok: true, data: getDefaultServer({ serverId: 'server', name: 'Singers' }) });
  t.after(() => delete window.ipcRenderer.fetchServer);
  const page = await openRecentTab(t, { friends: [chat('Ann', 1, { signature: 'hello', currentServerId: 'server' })] });
  assert.match(textOf(page.rows()[0]), /Ann.*Singers/);
  assert.doesNotMatch(textOf(page.rows()[0]), /hello/);
});

test('a stranger is listed too, grey and with the signature', async (t) => {
  const page = await openRecentTab(t, { friends: [chat('Ann', 1, { signature: 'hello', properties: { relationStatus: RelationStatus.Stranger } })] });
  assert.match(textOf(page.rows()[0]), /Ann.*hello/);
  assert.equal(isGrey(page.rows()[0]), true);
});

test('somebody who is blocked is not listed until that ends', async (t) => {
  const page = await openRecentTab(t, { friends: [chat('Ann', 2), chat('Ben', 1)] });
  const block = (isBlocked) => page.change(actions.updateFriends([{ targetId: 'Ann', update: { properties: { isBlocked } } }]));
  await block(true);
  assert.deepEqual(order(page), ['Ben', ...NAMES]);
  await block(false);
  assert.deepEqual(order(page), ['Ann', 'Ben', ...NAMES]);
});

test('a double click opens the private chat, and the right button the menu of a friend', async (t) => {
  const page = await openRecentTab(t, { friends: [chat('Ann', 1)] });
  await page.doubleClick(page.rows()[0]);
  assert.deepEqual([calls.opened, calls.openedWith], [['directMessage'], [{ targetId: 'Ann' }]]);
  await page.rightClick(page.rows()[0]);
  assert.equal(page.withText('direct-message').length + page.withText('view-profile').length > 0, true);
});

test('the search box finds names and notes', async (t) => {
  const page = await openRecentTab(t, { friends: [chat('Ann', 3), chat('Ben', 2, { properties: { note: 'Brother' } }), chat('Cid', 1)] });

  for (const [query, found] of Object.entries({ 'ANN': ['Ann'], ' ann ': ['Ann'], 'brother': ['Brother (Ben)'], 'ben': ['Brother (Ben)'], 'c': ['Cid', 'friend-verification'] })) {
    await page.write('query', query);
    assert.deepEqual(order(page), found, query);
  }
});

test('the search box finds names and notes in the list of friends too', async (t) => {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setFriends([chat('Ann', null), chat('Ben', null, { properties: { note: 'Brother' } }), chat('Cid', null)]));
  const page = await draw(t, createElement(FriendPageSidebar));
  const found = () => ['Ann', 'Ben', 'Cid'].filter((name) => page.text().includes(name));

  for (const [query, names] of Object.entries({ 'ANN': ['Ann'], ' ann ': ['Ann'], 'brother': ['Ben'], 'ben': ['Ben'], 'nobody': [] })) {
    await page.write('query', query);
    assert.deepEqual(found(), names, query);
  }
});

// The search for the people and the channels of a group, and the way from a result to its place in the list of channels.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node } from './dom-stubs.mjs';
import { actions, calls, draw, getDefaultServer, getDefaultUser, store, textOf } from './window-stubs.mjs';

const WEB_RTC = 'const noop = () => {}; const context = new Proxy({}, { get: () => noop }); export const useWebRTC = () => context;';

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/WebRTC' ? { url: 'provider:web-rtc', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'provider:web-rtc' ? { format: 'module', source: WEB_RTC, shortCircuit: true } : nextLoad(url, context)),
});

const { default: ServerPageSidebar } = await import('@/components/views/pages/server/ServerPageSidebar');
const { default: LocateMeProvider } = await import('@/providers/LocateMe');
const { Permission } = await import('@/types');
const { getDefaultChannel } = await import('@/utils/default');

let keyListeners = [];

window.addEventListener = (type, listener, options) => void (type === 'keydown' && keyListeners.push({ listener, isCapture: options === true || !!options?.capture }));
window.removeEventListener = (type, listener) => void (keyListeners = keyListeners.filter((entry) => entry.listener !== listener));

const scrolled = [];

Node.prototype.scrollIntoView = function () {
  scrolled.push(this.attributes.id);
};

const channel = (channelId, more) => getDefaultChannel({ channelId, name: channelId, ...more });

const member = (userId, currentChannelId, { nickname = null, level = Permission.Guest, ...more } = {}) => ({
  ...getDefaultUser({ userId, name: userId, displayId: '', signature: '', ...more }),
  currentChannelId,
  properties: { nickname, lastJoinChannelAt: 0, effectivePermissionLevel: level },
});

const CHANNELS = [channel('Single', { order: 1 }), channel('Child', { categoryId: 'Category' }), channel('Category', { type: 'category', order: 0 }), channel('lobby', { order: 2, isLobby: true })];

const MEMBERS = [
  member('me', 'Single'),
  member('Anna', 'Single', { signature: 'Out for lunch', displayId: '20000001' }),
  member('Bob', 'Child', { nickname: 'Captain', level: Permission.ChannelMod }),
  member('Carol', 'Category', { level: Permission.ServerOwner }),
];

const change = (action) => act(async () => void store.dispatch(action));

async function open(t) {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));
  store.dispatch(actions.setChannels(CHANNELS));
  store.dispatch(actions.setCurrentChannel(CHANNELS[0]));
  store.dispatch(actions.setOnlineMembers(MEMBERS));
  store.dispatch(actions.setSelectedItemId(null));
  const page = await draw(t, createElement(LocateMeProvider, null, createElement(ServerPageSidebar)));
  const wait = () => act(async () => await new Promise((resolve) => setTimeout(resolve, 150)));
  await wait();
  scrolled.length = 0;
  const classOf = (node) => node.attributes.class ?? '';
  const isShown = (node) => !node || (node.style?.display !== 'none' && isShown(node.parentNode));
  const panel = () => page.all((node) => node.attributes['data-popup-id'] === 'channelSearch')[0];
  const results = () => page.all((node) => classOf(node).includes('channel-item'), panel());
  const picture = (name, parent) => page.all((node) => classOf(node).includes(name), parent)[0];

  return {
    ...page,
    wait,
    isOpen: () => !!panel(),
    start: () => page.click(picture('/icon_search.png')),
    results: () => results().map(textOf),
    choose: (name) => page.click(results().find((node) => textOf(node).startsWith(name))),
    tab: (label) => page.click(page.all((node) => node.nodeName === 'BUTTON' && textOf(node) === label, panel())[0]),
    search: (text) => page.write('channel-search', text),
    toggleAdmins: () => page.click(picture('searchMgr.png', panel())),
    isAdminsOnly: () => !!picture('SearchMgrStateBkgrd.png', panel()),
    shownRows: () => page.all((node) => classOf(node).includes('channel-item') && !!node.attributes.id && isShown(node)).map((node) => node.attributes.id),
    close: (name) => page.click(picture('channelIcon.png', page.all((node) => node.attributes.id === name)[0])),
    chooseInMenu: async (label) => {
      await page.click(picture('icon_group_option.png'));
      await page.click(label);
    },
    pressEscape: () =>
      act(async () => {
        let isStopped = false;
        const event = { key: 'Escape', isComposing: false, preventDefault: () => {}, stopPropagation: () => void (isStopped = true) };
        for (const { listener } of keyListeners.filter(({ isCapture }) => isCapture)) listener(event);
        assert.equal(isStopped, true, 'The page behind hears the key too');
      }),
    selected: () => store.getState().ui.selectedItemId,
  };
}

test('without a text each tab lists everything it is for', async (t) => {
  const page = await open(t);
  assert.equal(page.isOpen(), false);
  await page.start();
  assert.deepEqual(page.results(), ['me', 'AnnaOut for lunch']);
  await page.tab('all-channel');
  assert.deepEqual(page.results(), ['me', 'AnnaOut for lunch', 'Captain', 'Carol']);
  await page.tab('channel-name');
  assert.deepEqual(page.results(), ['Category', 'Child', 'Single', 'lobby']);
});

test('people are found by their name, their name in the group and their number, channels by their name', async (t) => {
  const page = await open(t);
  await page.start();
  await page.tab('all-channel');

  for (const [text, results] of [
    ['ANN', ['AnnaOut for lunch']],
    ['bob', ['Captain']],
    [' capt ', ['Captain']],
    ['0001', ['AnnaOut for lunch']],
    ['lunch', []],
  ]) {
    await page.search(text);
    assert.deepEqual(page.results(), results, text);
  }

  await page.search('c');
  await page.tab('channel-name');
  assert.deepEqual(page.results(), ['Category', 'Child']);
});

test('the button for the admins leaves only them in the lists of people', async (t) => {
  const page = await open(t);
  await page.start();
  await page.tab('all-channel');
  await page.toggleAdmins();
  assert.deepEqual([page.isAdminsOnly(), page.results()], [true, ['Captain', 'Carol']]);
  await page.tab('channel-name');
  assert.equal(page.results().length, CHANNELS.length);
  await page.tab('current-channel');
  assert.deepEqual(page.results(), []);
  await page.toggleAdmins();
  assert.deepEqual([page.isAdminsOnly(), page.results().length], [false, 2]);
});

test('the menu of the group opens the search with the admins, also when it is open already', async (t) => {
  const page = await open(t);

  for (let i = 0; i < 2; i++) {
    await page.chooseInMenu('view-server-admins');
    assert.equal(page.isAdminsOnly(), true);
    await page.toggleAdmins();
  }
});

test('a person who is chosen is shown in the list of all channels, wherever they are', async (t) => {
  const page = await open(t);
  await page.close('category-Category');
  assert.deepEqual(page.shownRows(), ['category-Category', 'channel-Single', 'user-me', 'user-Anna', 'channel-lobby']);
  await page.click(page.withText('current-channel')[0]);
  await page.start();
  await page.tab('all-channel');
  await page.choose('Captain');
  await page.wait();
  assert.deepEqual([page.selected(), scrolled], ['user-Bob', ['user-Bob']]);
  assert.ok(page.shownRows().includes('user-Bob'));
  assert.equal(page.isOpen(), true);
});

test('a person who is chosen is shown in a list without its people, and nobody else with them', async (t) => {
  const page = await open(t);
  const nextMode = () => page.click(page.all((node) => node.attributes.class?.includes('/channel/icon_mode_channel_'))[0]);
  await nextMode();
  await page.start();
  await page.choose('Anna');
  await page.wait();
  assert.deepEqual(scrolled, ['user-Anna']);
  assert.deepEqual(page.shownRows(), ['category-Category', 'channel-Single', 'user-me', 'user-Anna', 'channel-lobby']);
  await nextMode();
  assert.deepEqual(page.shownRows(), ['category-Category', 'channel-Child', 'channel-Single', 'channel-lobby']);
});

test('the list goes back to the user when it appears later on', async (t) => {
  const page = await open(t);
  await page.start();
  await page.choose('Anna');
  await page.wait();
  await page.click(page.withText('current-channel')[0]);
  await page.click(page.all((node) => node.attributes.class?.includes('channel-tab') && textOf(node) === 'all-channel')[0]);
  await page.wait();
  assert.deepEqual(scrolled, ['user-Anna', 'user-me']);
});

test('a person in a closed channel of a closed category is shown as well', async (t) => {
  const page = await open(t);
  await page.close('channel-Child');
  await page.close('category-Category');
  await page.start();
  await page.tab('all-channel');
  await page.choose('Captain');
  await page.wait();
  assert.deepEqual(scrolled, ['user-Bob']);
  assert.ok(page.shownRows().includes('user-Bob'));
});

test('a channel that is chosen is shown and selected, and not entered', async (t) => {
  const page = await open(t);
  await page.close('category-Category');
  await page.start();
  await page.tab('channel-name');

  for (const [name, id] of [
    ['Child', 'channel-Child'],
    ['Category', 'category-Category'],
  ]) {
    scrolled.length = 0;
    await page.choose(name);
    await page.wait();
    assert.deepEqual([page.selected(), scrolled], [id, [id]]);
    assert.ok(page.shownRows().includes(id));
  }

  assert.deepEqual(calls.sent, []);
});

test('whoever leaves the group is gone from the results', async (t) => {
  const page = await open(t);
  await page.start();
  await change(actions.setOnlineMembers(MEMBERS.filter(({ userId }) => userId !== 'Anna')));
  assert.deepEqual(page.results(), ['me']);
});

test('the Escape key closes the search, but a menu above it first', async (t) => {
  const page = await open(t);
  await page.start();
  await page.click(page.all((node) => node.attributes.class?.includes('icon_group_option.png'))[0]);
  await page.pressEscape();
  assert.deepEqual([page.isOpen(), page.withText('view-server-admins').length], [true, 0]);
  await page.pressEscape();
  assert.equal(page.isOpen(), false);
});

test('the search ends with the group it is about', async (t) => {
  const page = await open(t);
  await page.start();
  await change(actions.setCurrentServer(getDefaultServer({ serverId: 'other' })));
  assert.equal(page.isOpen(), false);
});

// The button beside "all channels" decides what the list of channels shows.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node } from './dom-stubs.mjs';
import { actions, draw, getDefaultServer, getDefaultUser, store, textOf } from './window-stubs.mjs';

const WEB_RTC = 'const noop = () => {}; const context = new Proxy({}, { get: () => noop }); export const useWebRTC = () => context;';

registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/WebRTC' ? { url: 'provider:web-rtc', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'provider:web-rtc' ? { format: 'module', source: WEB_RTC, shortCircuit: true } : nextLoad(url, context)),
});

const { default: ServerPageSidebar } = await import('@/components/views/pages/server/ServerPageSidebar');
const { default: LocateMeProvider } = await import('@/providers/LocateMe');
const { getDefaultChannel } = await import('@/utils/default');

Node.prototype.scrollIntoView = () => {};

const channel = (channelId, more) => getDefaultChannel({ channelId, name: channelId, ...more });
const member = (userId, currentChannelId) => ({ ...getDefaultUser({ userId, name: userId }), currentChannelId, properties: { nickname: null, lastJoinChannelAt: 0, effectivePermissionLevel: 1 } });
const CHANNELS = [channel('category', { type: 'category', order: 0 }), channel('child', { categoryId: 'category' }), channel('single', { order: 1 })];
const change = (action) => act(async () => void store.dispatch(action));

// One category with a channel in it, and a channel of its own, each with somebody inside. The user is in the one that is asked for.
async function open(t, currentChannelId = 'single') {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));
  store.dispatch(actions.setChannels(CHANNELS));
  store.dispatch(actions.setCurrentChannel(CHANNELS.find(({ channelId }) => channelId === currentChannelId)));
  store.dispatch(actions.setOnlineMembers([member('in category', 'category'), member('in child', 'child'), member('in single', 'single'), member('me', currentChannelId)]));
  const page = await draw(t, createElement(LocateMeProvider, null, createElement(ServerPageSidebar)));

  // The list goes to the user when it appears.
  await act(async () => await new Promise((resolve) => setTimeout(resolve, 150)));

  const isShown = (node) => !node || (node.style?.display !== 'none' && isShown(node.parentNode));
  const rows = () => page.all((node) => /\bchannel-item\b/.test(node.attributes.class ?? '') && isShown(node));
  const nameOf = (row) => textOf(row.childNodes.find((node) => /truncate/.test(node.attributes?.class)));
  const row = (name) => rows().find((node) => nameOf(node) === name);
  const has = (node, picture) => node.find((child) => !!child.attributes?.class?.includes(picture));
  const button = () => page.all((node) => node.attributes.class?.includes('/channel/icon_mode_channel_'))[0];

  return {
    ...page,
    rows: () => rows().map(nameOf),
    marked: () =>
      rows()
        .filter((node) => has(node, 'mylocation.png'))
        .map(nameOf),
    toggle: (name) => page.click(has(row(name), 'channelIcon.png')),
    picture: () => button().attributes.class.match(/icon_mode_channel_(\w+)\.png/)[1],
    tooltip: () => button().attributes['data-tooltip'],
    next: () => page.click(button()),
  };
}

const EVERYTHING = ['category', 'in category', 'child', 'in child', 'single', 'in single', 'me'];

test('the button goes through what the list can show, and tells what comes next', async (t) => {
  const list = await open(t);

  for (const [picture, tooltip, rows] of [
    ['user', 'collapse-channels', EVERYTHING],
    ['firstlevel', 'view-all-channels', ['category', 'single']],
    ['allonly', 'view-all-channel-users', ['category', 'child', 'single']],
    ['user', 'collapse-channels', EVERYTHING],
  ]) {
    assert.deepEqual([list.picture(), list.tooltip(), list.rows()], [picture, tooltip, rows]);
    await list.next();
  }
});

test('a category and a channel open and close on their own, until the button is pressed again', async (t) => {
  const list = await open(t);
  await list.toggle('child');
  assert.deepEqual(list.rows(), ['category', 'in category', 'child', 'single', 'in single', 'me']);
  await list.next();
  await list.toggle('category');
  await list.toggle('child');
  assert.deepEqual(list.rows(), ['category', 'in category', 'child', 'in child', 'single']);
  await list.next();
  assert.deepEqual(list.rows(), ['category', 'child', 'single']);
  await list.toggle('category');
  assert.deepEqual(list.rows(), ['category', 'single']);
  await list.toggle('category');
  await list.toggle('single');
  assert.deepEqual(list.rows(), ['category', 'in category', 'child', 'single', 'in single', 'me']);
  await list.next();
  assert.deepEqual(list.rows(), EVERYTHING);
});

for (const [currentChannelId, collapsed, channelsOnly] of [
  ['category', 'category', 'category'],
  ['child', 'category', 'child'],
  ['single', 'single', 'single'],
]) {
  test(`without its people the list marks where the user in the ${currentChannelId} is`, async (t) => {
    const list = await open(t, currentChannelId);
    assert.deepEqual(list.marked(), ['me']);
    await list.next();
    assert.deepEqual(list.marked(), [collapsed]);
    await list.next();
    assert.deepEqual(list.marked(), [channelsOnly]);
  });
}

test('the tab of the current channel always shows who is in it', async (t) => {
  const list = await open(t);
  await list.next();
  await list.click('current-channel');
  assert.deepEqual(list.rows(), ['single', 'in single', 'me']);
  await list.toggle('single');
  await list.next();
  assert.deepEqual(list.rows(), ['single']);
});

test('another group begins with everything', async (t) => {
  const list = await open(t);
  await list.next();
  await change(actions.setCurrentServer(getDefaultServer({ serverId: 'other' })));
  assert.deepEqual([list.picture(), list.rows()], ['user', EVERYTHING]);
  await change(actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));
  assert.deepEqual([list.picture(), list.rows()], ['user', EVERYTHING]);
});

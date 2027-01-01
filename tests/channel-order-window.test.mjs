// The window that arranges the channels follows what is created, renamed and deleted while it is open, and moves channels whatever numbers they have.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { actions, calls, getDefaultServer, getDefaultUser, openWindow, store, textOf } from './window-stubs.mjs';

const { getDefaultChannel } = await import('@/utils/default');
const channel = (channelId, order, more = {}) => getDefaultChannel({ channelId, serverId: 'server', name: channelId, order, type: 'channel', categoryId: null, ...more });
const LOBBY = channel('lobby', 0, { isLobby: true });
const change = (action) => act(async () => void store.dispatch(action));

async function open(t, ...channels) {
  orders = [];
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  store.dispatch(actions.setCurrentServer(getDefaultServer({ serverId: 'server' })));
  store.dispatch(actions.setChannels([LOBBY, ...channels]));
  const page = await openWindow(t, 'editChannelOrder', { serverId: 'server' });
  const rows = () => page.all((node) => node.attributes.class?.includes('h-[25px]'));
  const row = (name) => rows().find((node) => textOf(node).startsWith(name));

  return {
    ...page,
    names: () => rows().map((node) => textOf(node).replace(/\(-?\d+\)$/, '')),
    numbers: () => rows().map((node) => textOf(node).match(/\(-?\d+\)$/)[0]),
    select: (name) => page.click(row(name)),
    selected: () =>
      rows()
        .filter((node) => node.attributes.class.includes('bg-list-selected') && !node.attributes.class.includes('hover:bg-list-selected'))
        .map((node) => textOf(node).replace(/\(-?\d+\)$/, '')),
    can: (button) => !page.withText(button)[0].attributes.class.split(' ').includes('disabled'),
  };
}

// One event carries all channels.
let orders = [];

window.ipcRenderer.socketSend = async (event, items) => {
  orders.push(...items.map(({ channelId, update }) => [event, channelId, update.order]));
  return { ok: true, data: null };
};

test('channels that are created, renamed and deleted meanwhile are followed', async (t) => {
  const page = await open(t, channel('a', 0), channel('b', 1));
  await change(actions.addChannels([{ data: channel('c', 2) }]));
  assert.deepEqual(page.names(), ['a', 'b', 'c']);
  await change(actions.updateChannels([{ channelId: 'b', update: { name: 'renamed' } }]));
  assert.deepEqual(page.names(), ['a', 'renamed', 'c']);
  await change(actions.removeChannels([{ channelId: 'a' }]));
  assert.deepEqual(page.names(), ['renamed', 'c']);
});

test('what was moved stays where it was put when another channel comes', async (t) => {
  const page = await open(t, channel('a', 0), channel('b', 1), channel('c', 2));
  await page.select('c');
  await page.click('move-top');
  assert.deepEqual(page.names(), ['c', 'a', 'b']);
  await change(actions.addChannels([{ data: channel('d', 3) }]));
  assert.deepEqual(page.names(), ['c', 'a', 'b', 'd']);
  await page.click('confirm');

  assert.deepEqual(orders.toSorted(), [
    ['editChannel', 'a', 1],
    ['editChannel', 'b', 2],
    ['editChannel', 'c', 0],
  ]);
});

test('channels with the same number can be moved up and down', async (t) => {
  const page = await open(t, channel('a', 1), channel('b', 1), channel('c', 1));
  await page.select('a');
  await page.click('move-down');
  assert.deepEqual(page.names(), ['b', 'a', 'c']);
  await page.click('move-down');
  assert.deepEqual(page.names(), ['b', 'c', 'a']);
  assert.deepEqual(page.numbers(), ['(0)', '(1)', '(2)']);
  assert.deepEqual([page.can('move-down'), page.can('move-bottom'), page.can('move-up')], [false, false, true]);
  await page.click('move-up');
  assert.deepEqual(page.names(), ['b', 'a', 'c']);
});

test('the channels of a category move within it', async (t) => {
  const page = await open(t, channel('category', 0, { type: 'category' }), channel('x', 0, { categoryId: 'category' }), channel('y', 1, { categoryId: 'category' }), channel('b', 1));
  await page.select('y');
  assert.equal(page.can('create'), false);
  await page.click('move-up');
  assert.deepEqual(page.names(), ['category', 'y', 'x', 'b']);
  assert.equal(page.can('move-up'), false);
});

test('a second click takes the choice back, and then nothing can be renamed or deleted', async (t) => {
  const page = await open(t, channel('a', 0), channel('b', 1));
  assert.equal(page.can('delete'), false);
  await page.select('b');
  assert.deepEqual([page.selected(), page.can('change-name'), page.can('delete')], [['b'], true, true]);
  await page.select('b');
  assert.deepEqual([page.selected(), page.can('change-name'), page.can('delete'), page.can('move-up')], [[], false, false, false]);
  await page.click('delete');
  assert.deepEqual(calls.opened, []);
});

test('a chosen channel that is deleted meanwhile is no longer chosen', async (t) => {
  const page = await open(t, channel('a', 0), channel('b', 1));
  await page.select('b');
  await change(actions.removeChannels([{ channelId: 'b' }]));
  assert.deepEqual([page.can('delete'), page.can('move-up')], [false, false]);
});

test('there is something to confirm while a number is not the place in the list', async (t) => {
  const page = await open(t, channel('a', 0), channel('b', 1));
  assert.equal(page.can('confirm'), false);
  await page.select('a');
  await page.click('move-down');
  assert.equal(page.can('confirm'), true);
  await page.click('move-up');
  assert.equal(page.can('confirm'), false);
  const withGap = await open(t, channel('a', 0), channel('b', 5));
  assert.equal(withGap.can('confirm'), true);
});

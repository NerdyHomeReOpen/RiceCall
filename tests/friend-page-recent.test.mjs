import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { createElement } from 'react';

import { calls, draw, textOf } from './window-stubs.mjs';

// The loading box needs the page around it, and no friend is shown here.
registerHooks({
  resolve: (specifier, context, nextResolve) => (specifier === '@/providers/Loading' ? { url: 'provider:loading', format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url === 'provider:loading' ? { format: 'module', source: 'export const useLoading = () => ({});', shortCircuit: true } : nextLoad(url, context)),
});

const { default: FriendPageSidebar } = await import('@/components/views/pages/friend/FriendPageSidebar');
const NAMES = ['friend-verification', 'system-message', 'stranger-greetings'];

async function openRecentTab(t) {
  const page = await draw(t, createElement(FriendPageSidebar));
  const [, recentTab] = page.all((node) => node.attributes.class?.split(' ').includes('friend-tab'));
  await page.click(recentTab);
  const rows = () => page.all((node) => node.attributes['data-list'] === 'recent')[0].childNodes;
  return { ...page, rows, names: () => rows().map(textOf), row: (name) => rows().find((node) => textOf(node) === name) };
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

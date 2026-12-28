import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { draw, tell } from './window-stubs.mjs';

const { default: FavoriteTip } = await import('@/components/features/favorite-tip');
const update = (properties) => ({ serverId: 'server', update: { properties } });

async function openTip(t) {
  const page = await draw(t, createElement(FavoriteTip));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  return { isShown: () => page.text().includes('favorite-success'), wait: (ms) => act(async () => t.mock.timers.tick(ms)) };
}

test('a new favourite is confirmed for three seconds', async (t) => {
  const tip = await openTip(t);
  assert.equal(tip.isShown(), false);
  await tell('serverUpdate', update({ isFavorite: true }));
  assert.equal(tip.isShown(), true);
  await tip.wait(2_900);
  assert.equal(tip.isShown(), true);
  await tip.wait(200);
  assert.equal(tip.isShown(), false);
});

test('a second favourite starts the three seconds again', async (t) => {
  const tip = await openTip(t);
  await tell('serverUpdate', update({ isFavorite: true }));
  await tip.wait(2_000);
  await tell('serverUpdate', update({ isFavorite: true }));
  await tip.wait(2_000);
  assert.equal(tip.isShown(), true);
  await tip.wait(1_100);
  assert.equal(tip.isShown(), false);
});

for (const [name, change] of [
  ['a removed favourite', update({ isFavorite: false })],
  ['another change of the relation', update({ serverPermissionLevel: 3 })],
  ['a change of the group itself', { serverId: 'server', update: { name: 'Group' } }],
]) {
  test(`${name} is not announced as a favourite`, async (t) => {
    const tip = await openTip(t);
    await tell('serverUpdate', change);
    assert.equal(tip.isShown(), false);
  });
}

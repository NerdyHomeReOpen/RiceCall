import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';

import { draw, textOf } from './window-stubs.mjs';

const { default: NotificationMenu } = await import('@/components/features/notification-menu');

async function openMenu(t, items) {
  const picked = [];
  const withClick = items.map((item) => (item.pictures ? { ...item, onClick: () => picked.push(item.id) } : item));
  const menu = await draw(t, createElement(NotificationMenu, { x: 0, y: 0, direction: 'right-bottom', items: withClick, onClose: () => picked.push('closed') }));
  return { ...menu, picked, pictures: () => menu.all((node) => node.attributes.alt === 'notification_image').length };
}

test('a menu without notifications says so, and a click only closes it', async (t) => {
  const menu = await openMenu(t, [{ id: 'none', label: 'Nothing unread' }]);
  await menu.click('Nothing unread');
  assert.deepEqual([menu.text(), menu.pictures(), menu.picked], ['Nothing unread', 0, ['closed']]);
});

test('a kind of notification shows how many there are, and who sent the first three', async (t) => {
  const requests = (count) => ({ id: 'requests', label: 'Requests', icon: 'friend', count, pictures: Array.from({ length: count }, (_, i) => `/${i}.png`) });
  const few = await openMenu(t, [requests(3)]);
  assert.deepEqual([few.text(), few.pictures()], ['Requests (3)', 3]);
  const many = await openMenu(t, [requests(30)]);
  assert.deepEqual([many.text(), many.pictures()], ['Requests (30)...(27)', 3]);
  await many.click(many.all((node) => textOf(node) === 'Requests (30)')[0]);
  assert.deepEqual(many.picked, ['requests', 'closed']);
});

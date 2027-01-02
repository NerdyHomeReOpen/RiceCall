import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';

import { calls, draw, getDefaultServer, getDefaultUser, textOf } from './window-stubs.mjs';

const { default: NotificationMenu } = await import('@/components/features/notification-menu');
const { useNotificationMenu } = await import('@/hooks/context-menus/useNotificationMenu');
const applications = (count) => Array.from({ length: count }, (_, i) => ({ sender: getDefaultUser({ userId: `user-${i}`, avatarUrl: `/${i}.png` }) }));
const invitations = (count) => Array.from({ length: count }, (_, i) => ({ server: getDefaultServer({ serverId: `server-${i}` }) }));

async function openMenu(t, { friendApplications = [], memberInvitations = [] }) {
  let closed = 0;

  const Menu = () => {
    const { buildNotificationMenu } = useNotificationMenu({ friendApplications, memberInvitations });
    return createElement(NotificationMenu, { x: 0, y: 0, direction: 'right-bottom', items: buildNotificationMenu(), onClose: () => void closed++ });
  };

  calls.opened.length = 0;
  const menu = await draw(t, createElement(Menu));
  const pictures = () => menu.all((node) => node.attributes.alt === 'notification_image').map((node) => node.attributes.src);
  return { ...menu, pictures, closed: () => closed };
}

test('a menu without notifications says so, and a click only closes it', async (t) => {
  const menu = await openMenu(t, {});
  await menu.click('no-unread-notify');
  assert.deepEqual([menu.text(), menu.pictures(), calls.opened, menu.closed()], ['no-unread-notify', [], [], 1]);
});

test('a kind of notification shows how many there are, and who sent the first three', async (t) => {
  const few = await openMenu(t, { friendApplications: applications(3) });
  assert.deepEqual([few.text(), few.pictures()], ['friend-verification (3)', ['/0.png', '/1.png', '/2.png']]);
  const many = await openMenu(t, { friendApplications: applications(30) });
  assert.deepEqual([many.text(), many.pictures().length], ['friend-verification (30)...(27)', 3]);
});

test('each kind opens its own window, and a group without a picture has the default one', async (t) => {
  const menu = await openMenu(t, { friendApplications: applications(1), memberInvitations: invitations(2) });
  assert.equal(menu.text(), 'friend-verification (1)member-invitation (2)');
  assert.ok(menu.pictures().every(Boolean));
  for (const label of ['friend-verification (1)', 'member-invitation (2)']) await menu.click(menu.all((node) => textOf(node) === label)[0]);
  assert.deepEqual(calls.opened, ['friendVerification', 'memberInvitation']);
  assert.equal(menu.closed(), 2);
});

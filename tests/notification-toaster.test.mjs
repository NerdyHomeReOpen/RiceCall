import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, draw, store, textOf } from './window-stubs.mjs';

const { default: NotificationToaster } = await import('@/components/features/notification-toaster');
const notification = (notificationId) => ({ notificationId, content: `notice ${notificationId}`, showStartsAt: 0, showEndsAt: 0 });
const setList = (...ids) => act(async () => store.dispatch(actions.setNotifications(ids.map(notification))));

async function open(t, ...ids) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await setList(...ids);
  const window = await draw(t, createElement(NotificationToaster));
  const [notice] = window.all((node) => node.attributes.class?.startsWith('notice-window'));
  const [closeButton] = window.all((node) => node.attributes.class?.includes('loading_close.png'));

  return {
    // What the user sees: null when the notice is below the window.
    shown: () => (notice.attributes.class.includes('away') ? null : textOf(notice).replace('system-notify', '')),
    text: () => textOf(notice).replace('system-notify', ''),
    close: () => window.click(closeButton),
    wait: (time) => act(async () => t.mock.timers.tick(time)),
  };
}

test('the latest notice is shown until the user closes it', async (t) => {
  const toaster = await open(t, 1);
  assert.equal(toaster.shown(), 'notice 1');
  await toaster.close();
  assert.equal(toaster.shown(), null);
  await toaster.wait(5000);
  assert.equal(toaster.shown(), null);
});

test('a notice that is no longer in the list goes away, and a new one is shown', async (t) => {
  const toaster = await open(t, 11);
  await setList();
  assert.equal(toaster.shown(), null);
  await setList(12);
  assert.equal(toaster.shown(), 'notice 12');
});

test('a notice that is no longer in the list leaves its place to one that still is', async (t) => {
  const toaster = await open(t, 21, 22);
  assert.equal(toaster.shown(), 'notice 22');
  await setList(21);
  assert.equal(toaster.shown(), 'notice 21');
});

test('after a notice was closed, the next one waits two seconds', async (t) => {
  const toaster = await open(t, 31, 32);
  await toaster.close();
  assert.equal(toaster.shown(), null);
  await toaster.wait(1999);
  assert.equal(toaster.shown(), null);
  await toaster.wait(1);
  assert.equal(toaster.shown(), 'notice 31');
  await toaster.close();
  await toaster.wait(5000);
  assert.equal(toaster.shown(), null);
});

test('a closed notice does not come back with the next reading of the list, and does not change while it goes', async (t) => {
  const toaster = await open(t, 41, 42);
  await toaster.close();
  assert.equal(toaster.text(), 'notice 42');
  await setList(41, 42);
  await toaster.wait(2000);
  assert.equal(toaster.shown(), 'notice 41');
  await toaster.close();
  await setList(41, 42);
  await toaster.wait(5000);
  assert.equal(toaster.shown(), null);
});

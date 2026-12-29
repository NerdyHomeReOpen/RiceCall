import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, calls, draw, getDefaultUser, store } from './window-stubs.mjs';

const { default: FriendPageHeader } = await import('@/components/views/pages/friend/FriendPageHeader');

async function openHeader(t) {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me', signature: 'before' })));
  const page = await draw(t, createElement(FriendPageHeader));
  const [field] = page.all((node) => node.nodeName === 'TEXTAREA');

  // The browser fires both when a field loses the focus; React listens to the second one.
  field.blur = () => field.dispatch('focusout');

  field.focus = () => field.dispatch('focusin');
  return { ...page, field, press: (key) => act(async () => field.dispatch('keydown', null, { key })), send: () => page.click(page.all((node) => node.attributes['aria-label'] === 'send')[0]) };
}

for (const how of ['Enter', 'the send button']) {
  test(`${how} saves the signature once`, async (t) => {
    const header = await openHeader(t);
    header.field.value = 'after';

    if (how === 'Enter') await header.press('Enter');
    else await header.send();

    assert.deepEqual(calls.sent, [['editUser', { update: { signature: 'after' } }]]);
  });
}

test('sending a signature that did not change does nothing', async (t) => {
  const header = await openHeader(t);
  await header.send();
  assert.deepEqual(calls.sent, []);
});

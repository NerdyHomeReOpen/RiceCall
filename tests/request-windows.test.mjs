import assert from 'node:assert/strict';
import { test } from 'node:test';

import { actions, calls, getDefaultServer, getDefaultUser, openWindow, store } from './window-stubs.mjs';

const sender = (name) => getDefaultUser({ userId: name, name, displayId: `${name.toLowerCase()}_1` });
const friendApplication = (name) => ({ sender: sender(name), description: 'Hello', sentAt: 0 });
const memberInvitation = (name) => ({ server: getDefaultServer({ serverId: name, name }), description: 'Hello', sentAt: 0 });
const buttons = (window, label) => window.withText(label).filter((node) => node.nodeName === 'BUTTON');

test('a friend request says who sent it, and can be answered with the keyboard', async (t) => {
  store.dispatch(actions.setFriendApplications([friendApplication('Ann'), friendApplication('Bob')]));
  const window = await openWindow(t, 'friendVerification');
  assert.match(window.text(), /Ann.*\(@ann_1\).*Bob.*\(@bob_1\)/);
  assert.deepEqual([buttons(window, 'accept').length, buttons(window, 'reject').length], [2, 2]);
  await window.click(buttons(window, 'accept')[1]);
  assert.deepEqual(calls.opened, ['approveFriend']);
});

test('each list names the text that came with a request in its own way', async (t) => {
  store.dispatch(actions.setFriendApplications([friendApplication('Ann')]));
  store.dispatch(actions.setMemberInvitations([memberInvitation('Group')]));
  assert.match((await openWindow(t, 'friendVerification')).text(), /note: Hello/);
  assert.match((await openWindow(t, 'memberInvitation')).text(), /member-invitation-description: Hello/);
});

test('an invitation to become a member can be answered with the keyboard', async (t) => {
  store.dispatch(actions.setMemberInvitations([memberInvitation('Group')]));
  const window = await openWindow(t, 'memberInvitation');
  assert.deepEqual([buttons(window, 'accept').length, buttons(window, 'reject').length], [1, 1]);
  await window.click(buttons(window, 'accept')[0]);

  assert.deepEqual(
    calls.sent.map(([event]) => event),
    ['acceptMemberInvitation'],
  );
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getDefaultServer, getDefaultUser, openWindow } from './window-stubs.mjs';

const receiver = getDefaultUser({ userId: 'other', name: 'Other' });
const server = getDefaultServer({ serverId: 'group', name: 'Group' });
const receiverMember = { ...receiver, properties: { contribution: 0 } };
const old = { description: 'Hello' };

const WINDOWS = [
  { type: 'applyFriend', data: { receiver }, sent: { friendApplication: old }, hasHint: true },
  { type: 'applyMember', data: { server }, sent: { memberApplication: old }, hasHint: false },
  { type: 'inviteMember', data: { serverId: 'group', receiverMember }, sent: { memberInvitation: old }, hasHint: false },
];

for (const { type, data, sent, hasHint } of WINDOWS) {
  test(`the note of ${type} takes 200 characters, for a new request and for a changed one`, async (t) => {
    const check = (window) => {
      const [note] = window.all((node) => node.nodeName === 'TEXTAREA');
      assert.equal(note.attributes.maxLength, '200');
      assert.equal(window.withText('input-max-length').length, hasHint ? 1 : 0);
    };

    check(await openWindow(t, type, data));
    const window = await openWindow(t, type, { ...data, ...sent });
    await window.click('modify');
    check(window);
  });
}

import assert from 'node:assert/strict';
import { test } from 'node:test';
import i18next from 'i18next';

import { actions, calls, getDefaultUser, openWindow, store } from './window-stubs.mjs';

const { unblockMemberFromChannel, unblockMemberFromServer, unblockUser } = await import('@/actions');
const { POPUP_TITLE_KEYS } = await import('@/configs/popup');
const { BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS, MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS, MEMBER_MANAGEMENT_TABLE_FIELDS } = await import('@/constants');
const { ContextMenu } = await import('@/utils/context-menu');

await i18next.init({ lng: 'cimode' });

const member = (userId) => ({ ...getDefaultUser({ userId, name: userId }), properties: { serverId: 'server', nickname: '', effectivePermissionLevel: 2 } });

test('the window of a nickname asks for the own one in another way than for the one of a member', async (t) => {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));
  const own = (await openWindow(t, 'editNickname', { serverId: 'server', member: member('me') })).text();
  assert.match(own, /please-enter-your-nickname/);
  assert.doesNotMatch(own, /please-enter-the-member-nickname/);
  const other = (await openWindow(t, 'editNickname', { serverId: 'server', member: member('other') })).text();
  assert.match(other, /please-enter-the-member-nickname/);
  assert.doesNotMatch(other, /please-enter-your-nickname/);
});

for (const [method, label] of [
  ['addUnblockMemberFromServerOption', 'remove-from-blacklist'],
  ['addUnblockMemberFromChannelOption', 'remove-from-blacklist'],
  ['addEditChannelOrderOption', 'channel-order'],
  ['addEditFriendGroupNameOption', 'rename-friend-group'],
  ['addAddFriendOption', 'add-friend'],
]) {
  test(`the entry of ${method} is called ${label} and still does its work`, () => {
    let runs = 0;
    const [option] = new ContextMenu()[method]({ isShown: true }, () => runs++).build();
    assert.equal(option.label, label);
    option.onClick();
    assert.equal(runs, 1);
  });
}

test('only the blacklists of a group and a channel ask about taking someone off a list', () => {
  for (const list of Object.values(calls)) list.length = 0;
  unblockMemberFromServer('ann', 'server', 'Ann');
  unblockMemberFromChannel('ann', 'server', 'channel', 'Ann');
  unblockUser('ann', 'Ann');

  assert.deepEqual(
    calls.openedWith.map(({ message }) => message),
    ['confirm-remove-from-blacklist', 'confirm-remove-from-blacklist', 'confirm-unblock-user'],
  );
});

test('the titles of the windows', () => {
  const { searchUser, editNickname, editChannelOrder, editFriendGroupName, serverAnnouncement } = POPUP_TITLE_KEYS;
  assert.deepEqual([searchUser, editNickname], ['apply-friend', 'member-card']);
  assert.deepEqual([editChannelOrder, editFriendGroupName, serverAnnouncement], ['edit-channel-order', 'edit-friend-group-name', 'server-announcement']);
});

test('the first column of the lists of members holds nicknames', () => {
  for (const fields of [MEMBER_MANAGEMENT_TABLE_FIELDS, MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS, BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS]) {
    assert.deepEqual([fields[0].translationKey, fields[0].key], ['nickname', 'name']);
  }

  assert.equal(MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS[1].translationKey, 'member-application-description');
});

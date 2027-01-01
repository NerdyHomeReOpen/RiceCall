import assert from 'node:assert/strict';
import { test } from 'node:test';

import { answer, calls, draw, getDefaultFriendGroup, getDefaultServer, getDefaultUser } from './window-stubs.mjs';

const { createElement } = await import('react');
const { Permission } = await import('@/types');
const { cleanMenu } = await import('@/utils');
const { getDefaultChannel } = await import('@/utils/default');
const { useChannelContextMenu } = await import('@/hooks/context-menus/useChannelContextMenu');
const { useFriendTabContextMenu } = await import('@/hooks/context-menus/useFriendTabContextMenu');
const { useQueueMemberContextMenu } = await import('@/hooks/context-menus/useQueueMemberContextMenu');
const { useServerCardContextMenu } = await import('@/hooks/context-menus/useServerCardContextMenu');
const { useServerSettingContextMenu } = await import('@/hooks/context-menus/useServerSettingContextMenu');
const { Guest, Member, ChannelMod, ServerAdmin, ServerOwner } = Permission;
const noop = () => {};
const user = getDefaultUser({ userId: 'me' });

const serverAs = (level, more) =>
  getDefaultServer({ serverId: 'server', lobbyId: 'lobby', name: 'Server', displayId: '20000001', ...more, properties: { ...getDefaultServer().properties, serverPermissionLevel: level } });

// The items that one of the App's menus shows.
async function build(t, useMenu, props) {
  let items;

  const Screen = () => {
    items = cleanMenu(useMenu(props).buildContextMenu());
    return null;
  };

  await draw(t, createElement(Screen));
  const find = (id) => items.flatMap((item) => [item, ...(item.submenuItems ?? [])]).find((item) => item.id === id);

  return {
    // One line for each group, with the items that cannot be used in brackets.
    groups: () =>
      items
        .map((item) => (item.id === 'separator' ? '|' : item.isDisabled ? `(${item.id})` : item.id))
        .join(' ')
        .split(' | '),
    has: (id) => !!find(id),
    isDisabled: (id) => !!find(id).isDisabled,
    isChecked: (id) => find(id).icon === 'checked',
    icons: () => Object.fromEntries(items.flatMap((item) => (item.icon ? [[item.id, item.icon]] : []))),
    choose: (id) => find(id).onClick(),
  };
}

const openGear = (t, level) => build(t, useServerSettingContextMenu, { user, currentServer: serverAs(level), onLocateMe: noop });

test('the menu of a server lists its admins, and the group chat for members, both unavailable', async (t) => {
  assert.deepEqual((await openGear(t, Guest)).groups(), ['apply-member (view-server-admins)', 'locate-me', 'report favorite-server']);
  assert.deepEqual((await openGear(t, Member)).groups(), ['(view-server-admins)', 'edit-nickname (member-group-chat) locate-me', 'report favorite-server']);
  assert.deepEqual((await openGear(t, ServerOwner)).groups()[0], 'member-management (view-server-admins)');
});

test('every item in the menu of a server has its icon', async (t) => {
  for (const level of [Guest, Member, ServerOwner]) {
    const menu = await openGear(t, level);
    assert.deepEqual(Object.keys(menu.icons()), menu.groups().join(' ').replaceAll(/[()]/g, '').split(' '));
  }
});

const openQueue = (t, { level = ChannelMod, position = 2, userId = 'other' } = {}) =>
  build(t, useQueueMemberContextMenu, {
    user,
    currentServer: serverAs(level),
    currentChannel: getDefaultChannel({ channelId: 'channel' }),
    queueMember: { ...getDefaultUser({ userId, name: 'Other' }), currentChannelId: 'channel', position, properties: { serverId: 'server', effectivePermissionLevel: Guest } },
    queueLength: 5,
    isMuted: false,
    isFriend: false,
    onMuteUser: noop,
    onUnmuteUser: noop,
  });

test('the menu of the queue groups what changes the queue, and then the shared microphone, which is unavailable', async (t) => {
  assert.deepEqual((await openQueue(t)).groups().slice(0, 2), ['move-up-queue move-down-queue move-to-queue-position-2 remove-from-queue clear-queue', '(share-mic-with-user)']);
  assert.deepEqual((await openQueue(t, { position: 0 })).groups().slice(0, 2), ['increase-queue-time remove-from-queue clear-queue', '(share-mic-with-user)']);
  assert.deepEqual((await openQueue(t, { level: Member })).groups(), ['direct-message view-profile add-friend set-mute']);
});

test('someone can be moved to the second place of the queue from behind it, by those who manage the queue', async (t) => {
  for (const position of [2, 4]) {
    const menu = await openQueue(t, { position });
    menu.choose('move-to-queue-position-2');
    assert.deepEqual(calls.sent, [['moveUserQueuePosition', { serverId: 'server', channelId: 'channel', userId: 'other', position: 1 }]]);
  }

  for (const position of [0, 1]) assert.equal((await openQueue(t, { position })).has('move-to-queue-position-2'), false);
  assert.equal((await openQueue(t, { level: Member })).has('move-to-queue-position-2'), false);
});

const FRIEND = 2;

function friendOf({ relationStatus = FRIEND, isBlocked = false, friendGroupId = null, hideOnline = false, notifyOnline = false } = {}) {
  return { ...getDefaultUser({ userId: 'friend', name: 'Friend' }), properties: { relationStatus, isBlocked, friendGroupId, hideOnline, notifyOnline, note: '' } };
}

const openFriend = (t, { friend, currentServer = serverAs(Member), ...props } = {}) =>
  build(t, useFriendTabContextMenu, {
    user,
    friend: friendOf(friend),
    friendGroups: [getDefaultFriendGroup({ friendGroupId: 'group', name: 'Group', order: 1 })],
    defaultFriendGroup: getDefaultFriendGroup({ name: 'Default' }),
    currentServer,
    canJoinFriendServer: true,
    onJoinFriendServer: noop,
    ...props,
  });

test('the menu of a friend', async (t) => {
  assert.deepEqual((await openFriend(t, { friend: { friendGroupId: 'group' } })).groups(), [
    'direct-message (start-temporary-chat) view-profile edit-note',
    'join-friend-server invite-friend-to-current-server',
    'permission-setting edit-friend-friend-group remove-from-friend-group block delete-friend',
  ]);
});

for (const [id, field] of [
  ['hide-online-to-friend', 'hideOnline'],
  ['notify-friend-online', 'notifyOnline'],
]) {
  test(`${id} shows whether it is on, and changes that`, async (t) => {
    for (const isOn of [false, true]) {
      const menu = await openFriend(t, { friend: { [field]: isOn } });
      assert.equal(menu.isChecked(id), isOn);
      menu.choose(id);
      assert.deepEqual(calls.sent, [['editFriend', { targetId: 'friend', update: { [field]: !isOn } }]]);
    }
  });
}

test('the browser is asked about notices when the user wants to hear of a friend, and not otherwise', async (t) => {
  let asked = 0;
  window.Notification = { requestPermission: async () => void asked++ };
  t.after(() => delete window.Notification);

  for (const [friend, id, count] of [
    [{ notifyOnline: true }, 'notify-friend-online', 0],
    [{}, 'hide-online-to-friend', 0],
    [{}, 'notify-friend-online', 1],
  ]) {
    (await openFriend(t, { friend })).choose(id);
    assert.equal(asked, count);
  }
});

test('what only friends can do is missing for strangers and for those who have not accepted yet', async (t) => {
  for (const relationStatus of [0, 1]) {
    const menu = await openFriend(t, { friend: { relationStatus } });
    for (const id of ['start-temporary-chat', 'join-friend-server', 'invite-friend-to-current-server']) assert.equal(menu.has(id), false, `${id} ${relationStatus}`);
  }
});

test("a friend's server can be joined when there is one to join", async (t) => {
  let joined = 0;
  const menu = await openFriend(t, { onJoinFriendServer: () => void joined++ });
  assert.equal(menu.isDisabled('join-friend-server'), false);
  menu.choose('join-friend-server');
  assert.equal(joined, 1);
  assert.equal((await openFriend(t, { canJoinFriendServer: false })).isDisabled('join-friend-server'), true);
});

test('a friend is invited into the current server after a confirmation, and not without a server', async (t) => {
  const menu = await openFriend(t);
  menu.choose('invite-friend-to-current-server');
  assert.deepEqual([calls.opened, calls.sent], [['dialogAlert'], []]);
  await answer('dialogAlert');

  assert.deepEqual(
    calls.sent.map(([event, { targetId, preset }]) => [event, targetId, preset.type]),
    [['sendDirectMessage', 'friend', 'dm']],
  );

  assert.match(calls.sent[0][1].preset.content, /\/join\?serverDisplayId=20000001'/);
  assert.equal((await openFriend(t, { currentServer: getDefaultServer() })).isDisabled('invite-friend-to-current-server'), true);
});

test('a blocked friend is not invited, as in the window that invites friends', async (t) => {
  assert.equal((await openFriend(t, { friend: { isBlocked: true } })).has('invite-friend-to-current-server'), false);
});

test('a friend leaves their group for the default one, unless they are already there', async (t) => {
  const menu = await openFriend(t, { friend: { friendGroupId: 'group' } });
  menu.choose('remove-from-friend-group');
  assert.deepEqual(calls.sent, [['editFriend', { targetId: 'friend', update: { friendGroupId: null } }]]);
  assert.equal((await openFriend(t)).has('remove-from-friend-group'), false);
  assert.equal((await openFriend(t, { friend: { friendGroupId: 'group', isBlocked: true } })).has('remove-from-friend-group'), false);
});

const openChannel = (t, level) =>
  build(t, useChannelContextMenu, {
    user,
    currentServer: serverAs(level),
    currentChannel: getDefaultChannel({ channelId: 'mine' }),
    channel: getDefaultChannel({ channelId: 'channel', name: 'Channel', visibility: 'public' }),
    movableChannelMemberIds: ['other'],
    movableServerMemberIds: ['other'],
    canJoin: true,
    isPasswordNeeded: false,
  });

test('the menu of a channel has no line between the broadcast and moving everyone, and the navigation channel is unavailable', async (t) => {
  assert.deepEqual((await openChannel(t, ServerAdmin)).groups(), [
    'join-channel view-or-edit',
    'create-channel create-sub-channel delete-channel',
    'broadcast move-all-user-to-channel edit-channel-order',
    'set-reception-lobby (set-navigation-channel)',
  ]);

  assert.equal((await openChannel(t, ChannelMod)).has('set-navigation-channel'), false);
});

test('a server in the list of recent ones can be removed from it, and in no other list', async (t) => {
  const recent = await build(t, useServerCardContextMenu, { user, server: serverAs(Member), isInRecentList: true, onJoinServer: noop });
  assert.match(recent.groups().at(-1), / remove-server-from-list$/);
  recent.choose('remove-server-from-list');
  assert.deepEqual(calls.sent, [['removeRecentServer', { serverId: 'server' }]]);
  const other = await build(t, useServerCardContextMenu, { user, server: serverAs(Member), isInRecentList: false, onJoinServer: noop });
  assert.equal(other.has('remove-server-from-list'), false);
});

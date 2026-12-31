// The menus and the lists of people offer only what Main Service lets this user do to that person as they are now.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { actions, draw, getDefaultServer, getDefaultUser, openWindow, store, textOf } from './window-stubs.mjs';

// The real ones take the microphone, and scroll a real list.
const PROVIDERS = {
  '@/providers/WebRTC': 'const noop = () => {}; export const useWebRTC = () => ({ muteUser: noop, unmuteUser: noop });',
  '@/providers/LocateMe': 'const noop = () => {}; const context = new Proxy({}, { get: () => noop }); export const useLocateMeContext = () => context;',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (PROVIDERS[specifier] ? { url: `provider:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('provider:') ? { format: 'module', source: PROVIDERS[url.slice('provider:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

const { default: QueueMemberTab } = await import('@/components/views/pages/server/QueueMemberTab');
const { default: UserTab } = await import('@/components/views/pages/server/UserTab');
const { useFriendTabContextMenu } = await import('@/hooks/context-menus/useFriendTabContextMenu');
const { getDefaultChannel, getDefaultFriend, getDefaultFriendGroup } = await import('@/utils/default');
const { Permission, RelationStatus } = await import('@/types');
const { Guest, Member, ChannelMod, ChannelAdmin, ServerAdmin, ServerOwner, Staff } = Permission;
const isItem = (node) => node.attributes.class?.split(' ').includes('relative');
const channel = getDefaultChannel({ channelId: 'channel', serverId: 'server', name: 'Channel', voiceMode: 'queue' });
const serverAs = (level) => getDefaultServer({ serverId: 'server', name: 'Group', lobbyId: 'lobby', properties: { ...getDefaultServer().properties, serverPermissionLevel: level } });

const relationOf = (more) =>
  getDefaultFriend({ ...getDefaultUser({ userId: 'other', name: 'Other' }), properties: { note: '', friendGroupId: null, relationStatus: RelationStatus.Stranger, isBlocked: false, ...more } });

const online = (effectivePermissionLevel, more = {}) => ({
  ...getDefaultUser({ userId: 'other', name: 'Other' }),
  currentChannelId: 'channel',
  properties: { serverId: 'server', nickname: null, contribution: 0, lastJoinChannelAt: 1, isTextMuted: false, isVoiceMuted: false, effectivePermissionLevel, ...more },
});

function enter(level, { other = online(Guest), friends = [], queue = [], globalPermissionLevel = Guest } = {}) {
  store.dispatch(actions.setUser(getDefaultUser({ userId: 'me', globalPermissionLevel })));
  store.dispatch(actions.setCurrentServer(serverAs(level)));
  store.dispatch(actions.setCurrentChannel(channel));
  store.dispatch(actions.setChannels([channel]));
  store.dispatch(actions.setOnlineMembers(other ? [other] : []));
  store.dispatch(actions.setFriends(friends));
  store.dispatch(actions.setQueueMembers(queue));
}

// The items in the menu of a row, with those that cannot be used in brackets.
async function menuOf(page, row) {
  await page.rightClick(row);
  const [menu] = page.all((node) => node.attributes.class?.split(' ').includes('context-menu-container'));
  return menu.childNodes.filter(isItem).map((node) => (/disabled/.test(node.attributes.class) || 'disabled' in node.attributes ? `(${textOf(node)})` : textOf(node)));
}

async function openUserTab(t, level, options) {
  enter(level, options);
  const page = await draw(t, createElement(UserTab, { member: options.other, channel, isPasswordNeeded: false }));
  const row = page.all((node) => node.attributes.class?.includes('user-info-card-container'))[0];
  return { items: () => menuOf(page, row), isDraggable: () => String(row.attributes.draggable ?? row.draggable) === 'true' };
}

async function openQueueTab(t, level, { position = 0, isQueueControlled = false, ...options } = {}) {
  enter(level, { ...options, queue: [{ userId: 'other', position, leftTime: 10, isQueueControlled }] });
  const page = await draw(t, createElement(QueueMemberTab, { queueMemberId: 'other' }));
  const row = page.all((node) => node.attributes.class?.includes('user-info-card-container'))[0];
  return { items: () => menuOf(page, row), isSilent: () => row.childNodes[0].attributes.class.includes('bg-[position:-12px_0]') };
}

test('somebody who may not speak cannot be put into the mic queue', async (t) => {
  assert.ok((await (await openUserTab(t, ChannelMod, { other: online(Guest) })).items()).includes('add-to-queue'));
  assert.ok((await (await openUserTab(t, ChannelMod, { other: online(Guest, { isVoiceMuted: true }) })).items()).includes('(add-to-queue)'));
});

for (const [name, open] of Object.entries({
  'the list of a channel': async (t, friends) => (await openUserTab(t, Member, { other: online(Guest), friends })).items(),
  'the mic queue': async (t, friends) => (await openQueueTab(t, Member, { friends })).items(),
  'the list of friends': async (t, [friend]) => {
    let items;

    const Screen = () => {
      const { buildContextMenu } = useFriendTabContextMenu({
        user: getDefaultUser({ userId: 'me' }),
        friend,
        friendGroups: [],
        defaultFriendGroup: getDefaultFriendGroup(),
        currentServer: serverAs(Member),
        canJoinFriendServer: false,
        onJoinFriendServer: () => {},
      });

      items = buildContextMenu().filter((item) => item.isShown);
      return null;
    };

    await draw(t, createElement(Screen));
    return items.map(({ id }) => id);
  },
})) {
  test(`${name}: somebody whom the user blocks cannot be asked to be a friend`, async (t) => {
    assert.ok((await open(t, [relationOf()])).includes('add-friend'));
    assert.ok(!(await open(t, [relationOf({ isBlocked: true })])).includes('add-friend'));
  });
}

for (const [level, other, isDraggable] of [
  [ChannelMod, Member, true],
  [ChannelMod, ChannelMod, true],
  [ServerAdmin, ServerAdmin, true],
  [ChannelMod, ChannelAdmin, false],
  [Member, Guest, false],
]) {
  test(`somebody of level ${other} ${isDraggable ? 'can' : 'cannot'} be dragged by level ${level}`, async (t) => {
    assert.equal((await openUserTab(t, level, { other: online(other) })).isDraggable(), isDraggable);
  });
}

// A controlled queue silences whoever is on the mic without the right to speak anyway, whoever looks at it.
for (const [level, other, isSilent] of [
  [ServerOwner, Member, true],
  [Member, Member, true],
  [Member, ChannelMod, false],
  [ServerOwner, ChannelMod, false],
]) {
  test(`in a controlled queue level ${other} is shown ${isSilent ? 'silenced' : 'speaking'} to level ${level}`, async (t) => {
    assert.equal((await openQueueTab(t, level, { other: online(other), isQueueControlled: true })).isSilent(), isSilent);
  });
}

const blockedMember = (serverPermissionLevel, channelPermissionLevel = Guest) => ({
  ...getDefaultUser({ userId: 'other', name: 'Blocked' }),
  properties: { serverId: 'server', nickname: null, contribution: 0, joinedAt: 1, serverPermissionLevel, channelPermissionLevel, serverBlockedUntil: -1, channelBlockedUntil: -1 },
});

async function openBlockList(t, type, level, blocked, globalPermissionLevel) {
  enter(level, { globalPermissionLevel });
  const names = ['fetchServerMembers', 'fetchChannelMembers'];
  for (const name of names) window.ipcRenderer[name] = async () => ({ ok: true, data: [blocked] });
  t.after(() => names.forEach((name) => delete window.ipcRenderer[name]));
  const page = await openWindow(t, type, { server: serverAs(level), channel });
  await act(async () => {});
  const row = page.all((node) => node.nodeName === 'TR' && textOf(node).includes('Blocked') && textOf(node).includes('permanent'))[0];
  return await menuOf(page, row);
}

for (const [type, level, blocked, canUnblock, globalLevel] of [
  ['serverSetting', ServerAdmin, blockedMember(Member), true],
  ['serverSetting', ServerAdmin, blockedMember(ServerAdmin), false],
  ['serverSetting', ServerOwner, blockedMember(ServerAdmin), true],
  ['serverSetting', Guest, blockedMember(ServerOwner), true, Staff],
  ['channelSetting', ChannelMod, blockedMember(Member, Member), true],
  ['channelSetting', ChannelMod, blockedMember(Member, ChannelMod), false],
  ['channelSetting', ChannelMod, blockedMember(ServerAdmin, Member), false],
  ['channelSetting', ServerAdmin, blockedMember(Member, ChannelAdmin), true],
]) {
  const { serverPermissionLevel, channelPermissionLevel } = blocked.properties;

  test(`${type}: level ${Math.max(level, globalLevel ?? 0)} ${canUnblock ? 'takes' : 'does not take'} level ${serverPermissionLevel}/${channelPermissionLevel} off the list`, async (t) => {
    const items = await openBlockList(t, type, level, blocked, globalLevel);
    assert.ok(items.includes('view-profile'));
    assert.equal(items.includes('remove-from-blacklist'), canUnblock);
  });
}

const event = (effectivePermissionLevel) => ({ ...online(effectivePermissionLevel), type: 'join', previousChannelId: null, nextChannelId: 'channel', timestamp: 1 });

for (const [name, before, now, items] of [
  ['was a guest and is a server admin now', Guest, ServerAdmin, ['view-profile']],
  ['was a server admin and is a member now', ServerAdmin, Member, ['view-profile', 'kick-server', 'block']],
  ['has left', Guest, null, ['view-profile', 'block']],
]) {
  test(`the events of a channel: somebody who ${name}`, async (t) => {
    enter(ServerAdmin, { other: now === null ? null : online(now) });
    store.dispatch(actions.clearChannelEvents());
    store.dispatch(actions.addChannelEvents([event(before)]));
    const page = await openWindow(t, 'channelEvent');
    assert.deepEqual(await menuOf(page, page.all((node) => node.attributes.class?.includes('event-row'))[0]), items);
  });
}

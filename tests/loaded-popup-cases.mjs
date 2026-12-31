// Every window that is about a record: the IDs it is opened with, what it asks Main Service, and what it shows once the answers are there.
import { json } from './api-stubs.mjs';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const { getDefaultChannel, getDefaultFriendGroup, getDefaultServer, getDefaultUser } = await import('@/utils/default');
const { Permission, RelationStatus } = await import('@/types');

const memberships = {
  serverId: 'server',
  nickname: 'Nick',
  serverPermissionLevel: Permission.Member,
  effectivePermissionLevel: Permission.Member,
  contribution: 0,
  joinedAt: 1,
  serverBlockedUntil: 0,
};

export const user = (userId = 'other') => getDefaultUser({ userId, name: `Name of ${userId}`, displayId: `id_${userId}` });
const member = (userId) => ({ ...user(userId), properties: memberships });
const friend = { ...user(), properties: { note: 'Note', friendGroupId: null, relationStatus: RelationStatus.Friend, isBlocked: false } };
const friendGroup = getDefaultFriendGroup({ friendGroupId: 'group', name: 'Friend group' });

const server = getDefaultServer({
  serverId: 'server',
  name: 'Server',
  displayId: '1001',
  applyNotice: 'Rules',
  properties: { ...getDefaultServer().properties, serverPermissionLevel: Permission.ServerOwner },
});

const channel = getDefaultChannel({ channelId: 'channel', name: 'Channel', serverId: 'server', order: 5 });
const shared = { ...getDefaultServer({ serverId: 'shared', name: 'Shared group' }), properties: { serverPermissionLevel: Permission.Member, contribution: 0, isOwned: false } };

// What Main Service has. The user who is asked for is the one in the question.
const RECORDS = {
  '/user': ({ userId }) => user(userId),
  '/servers/recent': () => [shared],
  '/servers/joined': () => [shared],
  '/servers/favorite': () => [shared],
  '/user-setting': () => ({ userId: 'me', forbidFriendApplications: true }),
  '/friend': () => friend,
  '/friend-group': () => friendGroup,
  '/friend-application': () => null,
  '/server': () => server,
  '/server-members': () => [],
  '/channel': () => channel,
  '/channel-members': () => [],
  '/member': ({ userId }) => member(userId),
  '/member-application': () => null,
  '/member-applications': () => [],
  '/member-invitation': () => null,
};

// What the main window has while the user is in the group, as the slices of the store name it.
export const HELD = { user: user('me'), friends: [friend], friendGroups: [friendGroup], currentServer: server, channels: [channel] };

const inServer = { userId: 'me', serverId: 'server' };
const ofChannel = { ...inServer, channelId: 'channel' };
const ofMember = { userId: 'other', serverId: 'server' };

// `asks` is for a window about something that the App does not have, `asksWithHeld` for one about what is in HELD. `shows` are the names of the fields and what is in them, or a text.
export const LOADED_POPUPS = {
  applyFriend: { request: { senderId: 'me', receiverId: 'other' }, asks: ['/friend-application', '/user'], shows: [/Name of other/] },
  applyMember: { request: inServer, asks: ['/member-application', '/server'], asksWithHeld: ['/member-application'], shows: [/Server/, /Rules/] },
  blockMember: { request: ofMember, asks: ['/member'], shows: [/confirm-block-user/] },
  channelSetting: { request: ofChannel, asks: ['/channel', '/channel-members', '/server'], asksWithHeld: ['/channel-members'], shows: [{ 'channel-name': 'Channel' }] },
  createChannel: { request: ofChannel, asks: ['/channel'], asksWithHeld: [], shows: [/Channel/] },
  directMessage: { request: { targetId: 'other' }, asks: ['/friend', '/user'], asksWithHeld: [], shows: [/Name of other/] },
  editChannelName: { request: ofChannel, asks: ['/channel'], asksWithHeld: [], shows: [{ 'channel-name': 'Channel' }] },
  // The channels are always those of the group that the user is in.
  editChannelOrder: { request: { serverId: 'server' }, asks: [], asksWithHeld: [], shows: [] },
  editFriendGroupName: { request: { userId: 'me', friendGroupId: 'group' }, asks: ['/friend-group'], asksWithHeld: [], shows: [{ 'friend-group-name': 'Friend group' }] },
  editFriendNote: { request: { userId: 'me', targetId: 'other' }, asks: ['/friend'], asksWithHeld: [], shows: [{ 'friend-note': 'Note' }] },
  editNickname: { request: ofMember, asks: ['/member'], shows: [{ nickname: 'Nick' }, /Name of other/] },
  inviteFriend: { request: inServer, asks: ['/server'], asksWithHeld: [], shows: [] },
  inviteMember: { request: { receiverId: 'other', serverId: 'server' }, asks: ['/member', '/member-invitation'], shows: [/Name of other \(id_other\)/] },
  kickMemberFromChannel: { request: { ...ofChannel, targetId: 'other' }, asks: ['/channel', '/member'], asksWithHeld: ['/member'], shows: [] },
  kickMemberFromServer: { request: ofMember, asks: ['/member'], shows: [] },
  memberApplicationSetting: { request: inServer, asks: ['/server'], asksWithHeld: [], shows: [{ 'apply-note': 'Rules' }] },
  serverApp: { request: inServer, asks: ['/server'], asksWithHeld: [], shows: [] },
  serverSetting: { request: inServer, asks: ['/member-applications', '/server', '/server-members'], asksWithHeld: ['/member-applications', '/server-members'], shows: [{ name: 'Server' }] },
  systemSetting: { request: { userId: 'me' }, asks: ['/user-setting'], shows: [] },
  userInfo: { request: { targetId: 'other' }, asks: ['/servers/recent', '/user'], asksWithHeld: ['/servers/recent'], shows: [/Name of other/, /@id_other/, /Shared group/] },
};

const refuse = (status, message) => () => json(status, { message });

// The ways in which a window can end up without what it asks for. Nobody is told, except when the session has ended: that has a place of its own.
export const FAILURES = {
  'an error of the server': { reply: refuse(500, 'message:internal-server-error') },
  'an answer that takes too long': { reply: () => Promise.reject(new DOMException('timed out', 'TimeoutError')) },
  'a session that has ended': { reply: refuse(401, 'message:login-required'), isSessionEnd: true },
};

export const replyWithRecord = (path, query) => json(200, { data: RECORDS[path](query) });
export const replyWithNothing = () => json(200, { data: null });

// Main Service that keeps every question about a record until the test has it answered.
export function createSlowService() {
  let waiting = [];
  const asked = [];

  return {
    asked,
    fetch: async (url) => {
      const { pathname, searchParams } = new URL(url);

      // Asked for a new token, it says no.
      if (pathname === '/token/verify') return json(401, { message: 'message:login-required' });

      if (!RECORDS[pathname]) return json(200, { data: null });
      const query = Object.fromEntries(searchParams);
      asked.push({ path: pathname, query });
      return await new Promise((resolve) => waiting.push({ path: pathname, query, resolve }));
    },
    // Answers what waits now; true when there was something.
    reply: (reply = replyWithRecord, isMeant = () => true) => {
      const meant = waiting.filter(isMeant);
      waiting = waiting.filter((question) => !meant.includes(question));
      for (const { path, query, resolve } of meant) resolve(reply(path, query));
      return meant.length > 0;
    },
  };
}

// Every popup that reads from Main Service before it can show something: what it is opened with, and what it has when the answers are there.
import { json } from './api-stubs.mjs';

process.env.MAIN_SERVICE_URL = 'https://api.example';

const { getDefaultChannel, getDefaultFriendGroup, getDefaultServer, getDefaultUser } = await import('@/utils/default');
const { Permission, RelationStatus } = await import('@/types');
const NO_LISTS = { recentServers: [], joinedServers: [], favoriteServers: [] };
const memberships = { serverId: 'server', nickname: 'Nick', serverPermissionLevel: Permission.Member, effectivePermissionLevel: Permission.Member, contribution: 0, joinedAt: 0, lastJoinChannelAt: 0 };
export const user = (userId = 'other') => getDefaultUser({ userId, name: `Name of ${userId}`, displayId: `id_${userId}` });
const member = (userId) => ({ ...user(userId), properties: memberships });
const friend = { ...user(), properties: { note: 'Note', friendGroupId: null, relationStatus: RelationStatus.Friend, isBlocked: false } };
const friendGroup = getDefaultFriendGroup({ friendGroupId: 'group', name: 'Friend group' });
const server = getDefaultServer({ serverId: 'server', name: 'Server', displayId: '1001', properties: { ...getDefaultServer().properties, serverPermissionLevel: Permission.ServerOwner } });
const channel = getDefaultChannel({ channelId: 'channel', name: 'Channel', serverId: 'server', order: 5 });

// What Main Service has. The user who is asked for is the one in the question.
const RECORDS = {
  '/user': ({ userId }) => user(userId),
  '/shared-servers': () => NO_LISTS,
  '/user-setting': () => ({ userId: 'me', forbidFriendApplications: false }),
  '/friend': () => friend,
  '/friend-group': () => friendGroup,
  '/friend-application': () => null,
  '/server': () => server,
  '/server-members': () => [member('other')],
  '/channel': () => channel,
  '/channels': () => [channel],
  '/channel-members': () => [member('other')],
  '/member': ({ userId }) => member(userId),
  '/member-application': () => null,
  '/member-applications': () => [],
  '/member-invitation': () => null,
};

const inServer = { userId: 'me', serverId: 'server' };
const ofChannel = { ...inServer, channelId: 'channel' };

// missing is what the user is told when Main Service answers that there is no such record.
export const LOADED_POPUPS = {
  applyFriend: { request: { senderId: 'me', receiverId: 'other' }, data: { receiver: user(), friendApplication: null }, missing: 'message:user-not-found' },
  applyMember: { request: inServer, data: { server, memberApplication: null }, missing: 'message:server-not-found' },
  blockMember: { request: { userId: 'other', serverId: 'server' }, data: { member: member('other') }, missing: 'message:data-not-found' },
  channelSetting: { request: ofChannel, data: { server, channel, channelMembers: [member('other')] }, missing: 'message:server-not-found' },
  createChannel: { request: ofChannel, data: { parent: channel }, missing: null },
  directMessage: { request: { targetId: 'other' }, data: { target: user() }, missing: 'message:user-not-found' },
  editChannelName: { request: ofChannel, data: { channel }, missing: 'message:channel-not-found' },
  editChannelOrder: { request: inServer, data: { channels: [channel] }, missing: null },
  editFriendGroupName: { request: { userId: 'me', friendGroupId: 'group' }, data: { friendGroup }, missing: 'message:data-not-found' },
  editFriendNote: { request: { userId: 'me', targetId: 'other' }, data: { friend }, missing: 'message:data-not-found' },
  editNickname: { request: inServer, data: { member: member('me') }, missing: 'message:data-not-found' },
  inviteFriend: { request: inServer, data: { server }, missing: 'message:server-not-found' },
  inviteMember: { request: { receiverId: 'other', serverId: 'server' }, data: { receiverMember: member('other'), memberInvitation: null }, missing: 'message:data-not-found' },
  kickMemberFromChannel: { request: { ...ofChannel, targetId: 'other' }, data: { channel, member: member('other') }, missing: 'message:channel-not-found' },
  kickMemberFromServer: { request: { userId: 'other', serverId: 'server' }, data: { member: member('other') }, missing: 'message:data-not-found' },
  memberApplicationSetting: { request: inServer, data: { server }, missing: 'message:server-not-found' },
  serverApp: { request: inServer, data: { server }, missing: 'message:server-not-found' },
  serverSetting: { request: inServer, data: { server, serverMembers: [member('other')], memberApplications: [] }, missing: 'message:server-not-found' },
  systemSetting: { request: { userId: 'me' }, data: { userSettings: RECORDS['/user-setting']() }, missing: 'message:data-not-found' },
  userInfo: { request: { targetId: 'other' }, data: { target: user(), targetServers: NO_LISTS }, missing: 'message:user-not-found' },
};

const refuse = (status, message) => () => json(status, { message });

// The ways in which a popup can end up without its data. message is what the user is told; null when that happens in another place.
export const FAILURES = {
  'an error of the server': { reply: refuse(500, 'message:internal-server-error'), message: 'message:internal-server-error' },
  'an answer that takes too long': { reply: () => Promise.reject(new DOMException('timed out', 'TimeoutError')), message: 'message:request-timeout' },
  'a session that has ended': { reply: refuse(401, 'message:login-required'), message: null },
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

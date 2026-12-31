// What a window is about, in the tests: Main Service answers these records, and the window is opened with their IDs.
import './dom-stubs.mjs';

const { store, setUser } = await import('@/store');
const { getDefaultUser } = await import('@/utils/default');
const answer = (data) => async () => ({ ok: true, data });
const ofServer = (server) => ({ userId: 'me', serverId: server.serverId });

const IDS = {
  applyFriend: ({ receiver }) => ({ senderId: 'me', receiverId: receiver.userId }),
  applyMember: ({ server }) => ofServer(server),
  blockMember: ({ serverId, member }) => ({ userId: member.userId, serverId }),
  channelSetting: ({ server, channel }) => ({ ...ofServer(server), channelId: channel.channelId }),
  createChannel: ({ serverId, parent }) => ({ userId: 'me', serverId, channelId: parent?.channelId }),
  directMessage: ({ target }) => ({ targetId: target.userId }),
  editChannelName: ({ serverId, channel }) => ({ userId: 'me', serverId, channelId: channel.channelId }),
  editFriendGroupName: ({ friendGroup }) => ({ userId: 'me', friendGroupId: friendGroup.friendGroupId }),
  editFriendNote: ({ friend }) => ({ userId: 'me', targetId: friend.userId }),
  editNickname: ({ serverId, member }) => ({ userId: member.userId, serverId }),
  inviteFriend: ({ server }) => ofServer(server),
  inviteMember: ({ serverId, receiverMember }) => ({ receiverId: receiverMember.userId, serverId }),
  kickMemberFromChannel: ({ serverId, channel, member }) => ({ userId: 'me', targetId: member.userId, serverId, channelId: channel.channelId }),
  kickMemberFromServer: ({ serverId, member }) => ({ userId: member.userId, serverId }),
  memberApplicationSetting: ({ server }) => ofServer(server),
  serverApp: ({ server }) => ofServer(server),
  serverSetting: ({ server }) => ofServer(server),
  systemSetting: ({ page }) => ({ userId: 'me', page }),
  userInfo: ({ target }) => ({ targetId: target.userId }),
};

export function toOpenData(type, records = {}) {
  if (!IDS[type]) return records;
  const { server = null, channel = records.parent ?? null, member = records.receiverMember ?? null, target = records.receiver ?? null, targetServers = {} } = records;

  Object.assign(window.ipcRenderer, {
    fetchServer: answer(server),
    fetchChannel: answer(channel),
    fetchMember: answer(member),
    fetchUser: answer(target),
    fetchFriend: answer(records.friend ?? null),
    fetchFriendGroup: answer(records.friendGroup ?? null),
    fetchFriendApplication: answer(records.friendApplication ?? null),
    fetchMemberApplication: answer(records.memberApplication ?? null),
    fetchMemberInvitation: answer(records.memberInvitation ?? null),
    fetchUserSetting: answer(records.userSettings ?? null),
    fetchRecentServers: answer(targetServers.recentServers ?? null),
    fetchJoinedServers: answer(targetServers.joinedServers ?? null),
    fetchFavoriteServers: answer(targetServers.favoriteServers ?? null),
    ...(records.systemSettings && { getSystemSettings: () => records.systemSettings }),
    // What a test answers by itself, such as a failure.
    ...records.answers,
  });

  // Every window has the user of the App, without whom it asks nothing.
  if (!store.getState().user.data.userId) store.dispatch(setUser(getDefaultUser({ userId: 'me' })));

  return IDS[type](records);
}

// Until everything that a window has asked for is in it.
export const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
};

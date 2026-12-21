import type * as Types from '@/types';

import { fromIpcResult } from '@/utils/ipc-result';

import { modules } from '@/main/modules';

// With the operator's own userId Main Service answers MyServer; without userId it answers Server.
function fetchServer(params: { userId: string; serverId: string }): Promise<Types.MyServer | null>;

function fetchServer(params: { serverId: string }): Promise<Types.Server | null>;

async function fetchServer(params: { userId?: string; serverId: string }): Promise<Types.MyServer | Types.Server | null> {
  return fromIpcResult(await modules.default.fetchServer(params));
}

// Each call throws ApiError on failure; screens catch it through useApiRequest.
export const api = {
  fetchUser: async (params: { userId: string }): Promise<Types.User | null> => {
    return fromIpcResult(await modules.default.fetchUser(params));
  },
  fetchUserHotReload: async (params: { userId: string }): Promise<Types.MyUser | null> => {
    return fromIpcResult(await modules.default.fetchUserHotReload(params));
  },
  fetchFriend: async (params: { userId: string; targetId: string }): Promise<Types.MyFriend | null> => {
    return fromIpcResult(await modules.default.fetchFriend(params));
  },
  fetchFriends: async (params: { userId: string }): Promise<Types.MyFriend[]> => {
    return fromIpcResult(await modules.default.fetchFriends(params));
  },
  fetchFriendActivities: async (params: { userId: string }): Promise<Types.MyFriendActivity[]> => {
    return fromIpcResult(await modules.default.fetchFriendActivities(params));
  },
  fetchFriendGroup: async (params: { userId: string; friendGroupId: string }): Promise<Types.MyFriendGroup | null> => {
    return fromIpcResult(await modules.default.fetchFriendGroup(params));
  },
  fetchFriendGroups: async (params: { userId: string }): Promise<Types.MyFriendGroup[]> => {
    return fromIpcResult(await modules.default.fetchFriendGroups(params));
  },
  fetchFriendApplication: async (params: { receiverId: string; senderId: string }): Promise<Types.FriendApplication | null> => {
    return fromIpcResult(await modules.default.fetchFriendApplication(params));
  },
  fetchFriendApplications: async (params: { receiverId: string }): Promise<Types.FriendApplication[]> => {
    return fromIpcResult(await modules.default.fetchFriendApplications(params));
  },
  fetchServer,
  fetchServers: async (params: { userId: string }): Promise<Types.MyServer[]> => {
    return fromIpcResult(await modules.default.fetchServers(params));
  },
  fetchServerMembers: async (params: { serverId: string }): Promise<Types.Member[]> => {
    return fromIpcResult(await modules.default.fetchServerMembers(params));
  },
  fetchServerOnlineMembers: async (params: { serverId: string }): Promise<Types.OnlineMember[]> => {
    return fromIpcResult(await modules.default.fetchServerOnlineMembers(params));
  },
  fetchChannel: async (params: { userId: string; serverId: string; channelId: string }): Promise<Types.MyChannel | null> => {
    return fromIpcResult(await modules.default.fetchChannel(params));
  },
  fetchChannels: async (params: { userId: string; serverId: string }): Promise<Types.MyChannel[]> => {
    return fromIpcResult(await modules.default.fetchChannels(params));
  },
  fetchChannelMembers: async (params: { serverId: string; channelId: string }): Promise<Types.Member<Types.ServerMember & Types.ChannelMember>[]> => {
    return fromIpcResult(await modules.default.fetchChannelMembers(params));
  },
  fetchMember: async (params: { userId: string; serverId: string }): Promise<Types.Member | null> => {
    return fromIpcResult(await modules.default.fetchMember(params));
  },
  fetchMemberApplication: async (params: { userId: string; serverId: string }): Promise<Types.MemberApplication | null> => {
    return fromIpcResult(await modules.default.fetchMemberApplication(params));
  },
  fetchMemberApplications: async (params: { serverId: string }): Promise<Types.MemberApplication[]> => {
    return fromIpcResult(await modules.default.fetchMemberApplications(params));
  },
  fetchMemberInvitation: async (params: { receiverId: string; serverId: string }): Promise<Types.MemberInvitation | null> => {
    return fromIpcResult(await modules.default.fetchMemberInvitation(params));
  },
  fetchMemberInvitations: async (params: { receiverId: string }): Promise<Types.MemberInvitation[]> => {
    return fromIpcResult(await modules.default.fetchMemberInvitations(params));
  },
  fetchNotifications: async (params: { region: Types.RegionKey }): Promise<Types.Notification[]> => {
    return fromIpcResult(await modules.default.fetchNotifications(params));
  },
  fetchAnnouncements: async (params: { region: Types.RegionKey }): Promise<Types.Announcement[]> => {
    return fromIpcResult(await modules.default.fetchAnnouncements(params));
  },
  fetchRecommendServers: async (params: { region: Types.RegionKey }): Promise<Types.RecommendServer[]> => {
    return fromIpcResult(await modules.default.fetchRecommendServers(params));
  },
  fetchDirectMessages: async (params: { targetId: string; page: number; sinceMs?: number; keyword?: string }): Promise<Types.HistoryPage | null> => {
    return fromIpcResult(await modules.default.fetchDirectMessages(params));
  },
  fetchChannelMessages: async (params: { serverId: string; channelId: string; page: number; sinceMs?: number; keyword?: string }): Promise<Types.HistoryPage | null> => {
    return fromIpcResult(await modules.default.fetchChannelMessages(params));
  },
  uploadImage: async (params: {
    folder: string;
    imageName: string;
    imageUint8Array: Uint8Array;
    targetServerId?: string;
    targetChannelId?: string;
  }): Promise<{ imageName: string; imageUrl: string } | null> => {
    return fromIpcResult(await modules.default.uploadImage(params));
  },
  searchServer: async (params: { query: string }): Promise<Types.MainServiceData<'/server/search'>> => {
    return fromIpcResult(await modules.default.searchServer(params));
  },
  searchUser: async (params: { query: string }): Promise<Types.MainServiceData<'/user/search'>> => {
    return fromIpcResult(await modules.default.searchUser(params));
  },
};

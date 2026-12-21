import { getToken } from '@/api';

import { toIpcResult } from '@/utils/ipc-result';

import type * as Types from '@/types';

import {
  fetchUser as _fetchUser,
  fetchFriend as _fetchFriend,
  fetchFriends as _fetchFriends,
  fetchFriendActivities as _fetchFriendActivities,
  fetchFriendGroup as _fetchFriendGroup,
  fetchFriendGroups as _fetchFriendGroups,
  fetchFriendApplication as _fetchFriendApplication,
  fetchFriendApplications as _fetchFriendApplications,
  fetchServer as _fetchServer,
  fetchServers as _fetchServers,
  fetchServerMembers as _fetchServerMembers,
  fetchServerOnlineMembers as _fetchServerOnlineMembers,
  fetchChannel as _fetchChannel,
  fetchChannels as _fetchChannels,
  fetchChannelMembers as _fetchChannelMembers,
  fetchMember as _fetchMember,
  fetchMemberApplication as _fetchMemberApplication,
  fetchMemberApplications as _fetchMemberApplications,
  fetchMemberInvitation as _fetchMemberInvitation,
  fetchMemberInvitations as _fetchMemberInvitations,
  fetchNotifications as _fetchNotifications,
  fetchAnnouncements as _fetchAnnouncements,
  fetchRecommendServers as _fetchRecommendServers,
  fetchDirectMessages as _fetchDirectMessages,
  fetchChannelMessages as _fetchChannelMessages,
  uploadImage as _uploadImage,
  searchServer as _searchServer,
  searchUser as _searchUser,
} from './requests';

export async function fetchUser(params: { userId: string }): Promise<Types.IpcResult<Types.User | null>> {
  return await toIpcResult(() => _fetchUser(params));
}

// Reloads the signed-in user, so Main Service answers MyUser.
export async function fetchUserHotReload(params: { userId: string }): Promise<Types.IpcResult<Types.MyUser | null>> {
  return await toIpcResult(async () => (getToken() ? ((await _fetchUser(params)) as Types.MyUser | null) : null));
}

export async function fetchFriend(params: { userId: string; targetId: string }): Promise<Types.IpcResult<Types.MyFriend | null>> {
  return await toIpcResult(() => _fetchFriend(params));
}

export async function fetchFriends(params: { userId: string }): Promise<Types.IpcResult<Types.MyFriend[]>> {
  return await toIpcResult(() => _fetchFriends(params));
}

export async function fetchFriendActivities(params: { userId: string }): Promise<Types.IpcResult<Types.MyFriendActivity[]>> {
  return await toIpcResult(() => _fetchFriendActivities(params));
}

export async function fetchFriendGroup(params: { userId: string; friendGroupId: string }): Promise<Types.IpcResult<Types.MyFriendGroup | null>> {
  return await toIpcResult(() => _fetchFriendGroup(params));
}

export async function fetchFriendGroups(params: { userId: string }): Promise<Types.IpcResult<Types.MyFriendGroup[]>> {
  return await toIpcResult(() => _fetchFriendGroups(params));
}

export async function fetchFriendApplication(params: { receiverId: string; senderId: string }): Promise<Types.IpcResult<Types.FriendApplication | null>> {
  return await toIpcResult(() => _fetchFriendApplication(params));
}

export async function fetchFriendApplications(params: { receiverId: string }): Promise<Types.IpcResult<Types.FriendApplication[]>> {
  return await toIpcResult(() => _fetchFriendApplications(params));
}

export async function fetchServer(params: { userId?: string; serverId: string }): Promise<Types.IpcResult<Types.MyServer | Types.Server | null>> {
  return await toIpcResult(() => _fetchServer(params));
}

export async function fetchServers(params: { userId: string }): Promise<Types.IpcResult<Types.MyServer[]>> {
  return await toIpcResult(() => _fetchServers(params));
}

export async function fetchServerMembers(params: { serverId: string }): Promise<Types.IpcResult<Types.Member[]>> {
  return await toIpcResult(() => _fetchServerMembers(params));
}

export async function fetchServerOnlineMembers(params: { serverId: string }): Promise<Types.IpcResult<Types.OnlineMember[]>> {
  return await toIpcResult(() => _fetchServerOnlineMembers(params));
}

export async function fetchChannel(params: { userId: string; serverId: string; channelId: string }): Promise<Types.IpcResult<Types.MyChannel | null>> {
  return await toIpcResult(() => _fetchChannel(params));
}

export async function fetchChannels(params: { userId: string; serverId: string }): Promise<Types.IpcResult<Types.MyChannel[]>> {
  return await toIpcResult(() => _fetchChannels(params));
}

export async function fetchChannelMembers(params: { serverId: string; channelId: string }): Promise<Types.IpcResult<Types.Member<Types.ServerMember & Types.ChannelMember>[]>> {
  return await toIpcResult(() => _fetchChannelMembers(params));
}

export async function fetchMember(params: { userId: string; serverId: string }): Promise<Types.IpcResult<Types.Member | null>> {
  return await toIpcResult(() => _fetchMember(params));
}

export async function fetchMemberApplication(params: { userId: string; serverId: string }): Promise<Types.IpcResult<Types.MemberApplication | null>> {
  return await toIpcResult(() => _fetchMemberApplication(params));
}

export async function fetchMemberApplications(params: { serverId: string }): Promise<Types.IpcResult<Types.MemberApplication[]>> {
  return await toIpcResult(() => _fetchMemberApplications(params));
}

export async function fetchMemberInvitation(params: { receiverId: string; serverId: string }): Promise<Types.IpcResult<Types.MemberInvitation | null>> {
  return await toIpcResult(() => _fetchMemberInvitation(params));
}

export async function fetchMemberInvitations(params: { receiverId: string }): Promise<Types.IpcResult<Types.MemberInvitation[]>> {
  return await toIpcResult(() => _fetchMemberInvitations(params));
}

export async function fetchNotifications(params: { region: string }): Promise<Types.IpcResult<Types.Notification[]>> {
  return await toIpcResult(() => _fetchNotifications(params));
}

export async function fetchAnnouncements(params: { region: string }): Promise<Types.IpcResult<Types.Announcement[]>> {
  return await toIpcResult(() => _fetchAnnouncements(params));
}

export async function fetchRecommendServers(params: { region: string }): Promise<Types.IpcResult<Types.RecommendServer[]>> {
  return await toIpcResult(() => _fetchRecommendServers(params));
}

export async function fetchDirectMessages(params: { targetId: string; page: number; sinceMs?: number; keyword?: string }): Promise<Types.IpcResult<Types.HistoryPage | null>> {
  return await toIpcResult(() => _fetchDirectMessages(params));
}

export async function fetchChannelMessages(params: { serverId: string; channelId: string; page: number; sinceMs?: number; keyword?: string }): Promise<Types.IpcResult<Types.HistoryPage | null>> {
  return await toIpcResult(() => _fetchChannelMessages(params));
}

export async function uploadImage(params: {
  folder: string;
  imageName: string;
  imageUint8Array: Uint8Array;
  targetServerId?: string;
  targetChannelId?: string;
}): Promise<Types.IpcResult<{ imageName: string; imageUrl: string } | null>> {
  return await toIpcResult(() => _uploadImage(params));
}

export async function searchServer(params: { query: string }): Promise<Types.IpcResult<Types.MainServiceData<'/server/search'>>> {
  return await toIpcResult(() => _searchServer(params));
}

export async function searchUser(params: { query: string }): Promise<Types.IpcResult<Types.MainServiceData<'/user/search'>>> {
  return await toIpcResult(() => _searchUser(params));
}

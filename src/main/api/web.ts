import type { ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import {
  fetchUser as _fetchUser,
  fetchMyUser as _fetchMyUser,
  fetchUserSetting as _fetchUserSetting,
  fetchFriend as _fetchFriend,
  fetchFriends as _fetchFriends,
  fetchFriendActivities as _fetchFriendActivities,
  fetchFriendGroup as _fetchFriendGroup,
  fetchFriendGroups as _fetchFriendGroups,
  fetchFriendApplication as _fetchFriendApplication,
  fetchFriendApplications as _fetchFriendApplications,
  fetchServer as _fetchServer,
  fetchServers as _fetchServers,
  fetchRecentServers as _fetchRecentServers,
  fetchJoinedServers as _fetchJoinedServers,
  fetchFavoriteServers as _fetchFavoriteServers,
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
  createAttachments as _createAttachments,
  uploadImage as _uploadImage,
  searchServer as _searchServer,
  searchUser as _searchUser,
  fetchCountries as _fetchCountries,
  fetchStaffList as _fetchStaffList,
} from './requests';

export async function fetchUser(params: { userId: string }): Promise<ApiResult<Types.User | null>> {
  return await _fetchUser(params);
}

export async function fetchMyUser(): Promise<ApiResult<Types.MyUser | null>> {
  return await _fetchMyUser();
}

export async function fetchUserSetting(params: { userId: string }): Promise<ApiResult<Types.MyUserSetting | null>> {
  return await _fetchUserSetting(params);
}

export async function fetchFriend(params: { userId: string; targetId: string }): Promise<ApiResult<Types.MyFriend | null>> {
  return await _fetchFriend(params);
}

export async function fetchFriends(params: { userId: string }): Promise<ApiResult<Types.MyFriend[]>> {
  return await _fetchFriends(params);
}

export async function fetchFriendActivities(params: { userId: string }): Promise<ApiResult<Types.MyFriendActivity[]>> {
  return await _fetchFriendActivities(params);
}

export async function fetchFriendGroup(params: { userId: string; friendGroupId: string }): Promise<ApiResult<Types.MyFriendGroup | null>> {
  return await _fetchFriendGroup(params);
}

export async function fetchFriendGroups(params: { userId: string }): Promise<ApiResult<Types.MyFriendGroup[]>> {
  return await _fetchFriendGroups(params);
}

export async function fetchFriendApplication(params: { receiverId: string; senderId: string }): Promise<ApiResult<Types.FriendApplication | null>> {
  return await _fetchFriendApplication(params);
}

export async function fetchFriendApplications(params: { receiverId: string }): Promise<ApiResult<Types.FriendApplication[]>> {
  return await _fetchFriendApplications(params);
}

export async function fetchServer(params: { userId?: string; serverId: string }): Promise<ApiResult<Types.MyServer | Types.Server | null>> {
  return await _fetchServer(params);
}

export async function fetchServers(params: { userId: string }): Promise<ApiResult<Types.MyServer[]>> {
  return await _fetchServers(params);
}

export async function fetchRecentServers(params: { userId: string }): Promise<ApiResult<Types.SharedServer[] | null>> {
  return await _fetchRecentServers(params);
}

export async function fetchJoinedServers(params: { userId: string }): Promise<ApiResult<Types.SharedServer[] | null>> {
  return await _fetchJoinedServers(params);
}

export async function fetchFavoriteServers(params: { userId: string }): Promise<ApiResult<Types.SharedServer[] | null>> {
  return await _fetchFavoriteServers(params);
}

export async function fetchServerMembers(params: { serverId: string }): Promise<ApiResult<Types.Member[]>> {
  return await _fetchServerMembers(params);
}

export async function fetchServerOnlineMembers(params: { serverId: string }): Promise<ApiResult<Types.OnlineMember[]>> {
  return await _fetchServerOnlineMembers(params);
}

export async function fetchChannel(params: { userId: string; serverId: string; channelId: string }): Promise<ApiResult<Types.MyChannel | null>> {
  return await _fetchChannel(params);
}

export async function fetchChannels(params: { userId: string; serverId: string }): Promise<ApiResult<Types.MyChannel[]>> {
  return await _fetchChannels(params);
}

export async function fetchChannelMembers(params: { serverId: string; channelId: string }): Promise<ApiResult<Types.Member<Types.ServerMember & Types.ChannelMember>[]>> {
  return await _fetchChannelMembers(params);
}

export async function fetchMember(params: { userId: string; serverId: string }): Promise<ApiResult<Types.Member | null>> {
  return await _fetchMember(params);
}

export async function fetchMemberApplication(params: { userId: string; serverId: string }): Promise<ApiResult<Types.MemberApplication | null>> {
  return await _fetchMemberApplication(params);
}

export async function fetchMemberApplications(params: { serverId: string }): Promise<ApiResult<Types.MemberApplication[]>> {
  return await _fetchMemberApplications(params);
}

export async function fetchMemberInvitation(params: { receiverId: string; serverId: string }): Promise<ApiResult<Types.MemberInvitation | null>> {
  return await _fetchMemberInvitation(params);
}

export async function fetchMemberInvitations(params: { receiverId: string }): Promise<ApiResult<Types.MemberInvitation[]>> {
  return await _fetchMemberInvitations(params);
}

export async function fetchNotifications(params: { region: string }): Promise<ApiResult<Types.Notification[]>> {
  return await _fetchNotifications(params);
}

export async function fetchAnnouncements(params: { region: string }): Promise<ApiResult<Types.Announcement[]>> {
  return await _fetchAnnouncements(params);
}

export async function fetchRecommendServers(params: { region: string }): Promise<ApiResult<Types.RecommendServer[]>> {
  return await _fetchRecommendServers(params);
}

export async function fetchDirectMessages(params: { targetId: string; page: number; sinceMs?: number; keyword?: string }): Promise<ApiResult<Types.HistoryPage | null>> {
  return await _fetchDirectMessages(params);
}

export async function fetchChannelMessages(params: { serverId: string; channelId: string; page: number; sinceMs?: number; keyword?: string }): Promise<ApiResult<Types.HistoryPage | null>> {
  return await _fetchChannelMessages(params);
}

export async function createAttachments(params: Types.MainServiceBody<'/attachments/create'>): Promise<ApiResult<Types.MainServiceData<'/attachments/create'>>> {
  return await _createAttachments(params);
}

export async function uploadImage(params: {
  folder: string;
  imageName: string;
  imageUint8Array: Uint8Array;
  targetServerId?: string;
  targetChannelId?: string;
}): Promise<ApiResult<{ imageName: string; imageUrl: string } | null>> {
  return await _uploadImage(params);
}

export async function searchServer(params: { query: string }): Promise<ApiResult<Types.MainServiceData<'/server/search'>>> {
  return await _searchServer(params);
}

export async function searchUser(params: { query: string }): Promise<ApiResult<Types.MainServiceData<'/user/search'>>> {
  return await _searchUser(params);
}

export async function fetchCountries(): Promise<ApiResult<string[]>> {
  return await _fetchCountries();
}

export async function fetchStaffList(): Promise<ApiResult<Types.Staff[]>> {
  return await _fetchStaffList();
}

import type * as Types from '@/types';
import type { ApiHandlers } from '@/types/preload';

import { modules } from '@/main/modules';

export const api: ApiHandlers = {
  fetchUser: (params) => modules.default.fetchUser(params),
  fetchMyUser: () => modules.default.fetchMyUser(),
  fetchUserSetting: (params) => modules.default.fetchUserSetting(params),
  fetchFriend: (params) => modules.default.fetchFriend(params),
  fetchFriends: (params) => modules.default.fetchFriends(params),
  fetchFriendActivities: (params) => modules.default.fetchFriendActivities(params),
  fetchFriendGroup: (params) => modules.default.fetchFriendGroup(params),
  fetchFriendGroups: (params) => modules.default.fetchFriendGroups(params),
  fetchFriendApplication: (params) => modules.default.fetchFriendApplication(params),
  fetchFriendApplications: (params) => modules.default.fetchFriendApplications(params),
  // A function that passes its parameters on cannot show that the answer depends on them.
  fetchServer: ((params: Types.MainServiceQuery<'/server'>) => modules.default.fetchServer(params)) as ApiHandlers['fetchServer'],
  fetchServers: (params) => modules.default.fetchServers(params),
  fetchRecentServers: (params) => modules.default.fetchRecentServers(params),
  fetchJoinedServers: (params) => modules.default.fetchJoinedServers(params),
  fetchFavoriteServers: (params) => modules.default.fetchFavoriteServers(params),
  fetchServerMembers: (params) => modules.default.fetchServerMembers(params),
  fetchServerOnlineMembers: (params) => modules.default.fetchServerOnlineMembers(params),
  fetchChannel: (params) => modules.default.fetchChannel(params),
  fetchChannels: (params) => modules.default.fetchChannels(params),
  fetchChannelMembers: (params) => modules.default.fetchChannelMembers(params),
  fetchMember: (params) => modules.default.fetchMember(params),
  fetchMemberApplication: (params) => modules.default.fetchMemberApplication(params),
  fetchMemberApplications: (params) => modules.default.fetchMemberApplications(params),
  fetchMemberInvitation: (params) => modules.default.fetchMemberInvitation(params),
  fetchMemberInvitations: (params) => modules.default.fetchMemberInvitations(params),
  fetchNotifications: (params) => modules.default.fetchNotifications(params),
  fetchAnnouncements: (params) => modules.default.fetchAnnouncements(params),
  fetchRecommendServers: (params) => modules.default.fetchRecommendServers(params),
  fetchDirectMessages: (params) => modules.default.fetchDirectMessages(params),
  fetchChannelMessages: (params) => modules.default.fetchChannelMessages(params),
  createAttachments: (params) => modules.default.createAttachments(params),
  uploadImage: (params) => modules.default.uploadImage(params),
  searchServer: (params) => modules.default.searchServer(params),
  searchUser: (params) => modules.default.searchUser(params),
  fetchCountries: () => modules.default.fetchCountries(),
  fetchStaffList: () => modules.default.fetchStaffList(),
};

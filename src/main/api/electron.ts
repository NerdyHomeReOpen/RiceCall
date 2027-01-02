import { ipcMain } from 'electron';

import type * as Types from '@/types';

import type { UploadImageParams } from './requests';
import {
  fetchUser,
  fetchMyUser,
  fetchUserSetting,
  fetchFriend,
  fetchFriends,
  fetchFriendActivities,
  fetchFriendGroup,
  fetchFriendGroups,
  fetchFriendApplication,
  fetchFriendApplications,
  fetchServer,
  fetchServers,
  fetchRecentServers,
  fetchJoinedServers,
  fetchFavoriteServers,
  fetchServerMembers,
  fetchServerOnlineMembers,
  fetchChannel,
  fetchChannels,
  fetchChannelMembers,
  fetchMember,
  fetchMemberApplication,
  fetchMemberApplications,
  fetchMemberInvitation,
  fetchMemberInvitations,
  fetchNotifications,
  fetchAnnouncements,
  fetchRecommendServers,
  fetchDirectMessages,
  fetchChannelMessages,
  createAttachments,
  uploadImage,
  searchServer,
  searchUser,
  fetchCountries,
  fetchStaffList,
} from './requests';

export function registerApiHandlers(): void {
  ipcMain.handle('fetch-user', async (_, params: Types.MainServiceQuery<'/user'>) => {
    return await fetchUser(params);
  });

  ipcMain.handle('fetch-my-user', async () => {
    return await fetchMyUser();
  });

  ipcMain.handle('fetch-user-setting', async (_, params: Types.MainServiceQuery<'/user-setting'>) => {
    return await fetchUserSetting(params);
  });

  ipcMain.handle('fetch-friend', async (_, params: Types.MainServiceQuery<'/friend'>) => {
    return await fetchFriend(params);
  });

  ipcMain.handle('fetch-friends', async (_, params: Types.MainServiceQuery<'/friends'>) => {
    return await fetchFriends(params);
  });

  ipcMain.handle('fetch-friend-activities', async (_, params: Types.MainServiceQuery<'/friend-activities'>) => {
    return await fetchFriendActivities(params);
  });

  ipcMain.handle('fetch-friend-group', async (_, params: Types.MainServiceQuery<'/friend-group'>) => {
    return await fetchFriendGroup(params);
  });

  ipcMain.handle('fetch-friend-groups', async (_, params: Types.MainServiceQuery<'/friend-groups'>) => {
    return await fetchFriendGroups(params);
  });

  ipcMain.handle('fetch-friend-application', async (_, params: Types.MainServiceQuery<'/friend-application'>) => {
    return await fetchFriendApplication(params);
  });

  ipcMain.handle('fetch-friend-applications', async (_, params: Types.MainServiceQuery<'/friend-applications'>) => {
    return await fetchFriendApplications(params);
  });

  ipcMain.handle('fetch-server', async (_, params: Types.MainServiceQuery<'/server'>) => {
    return await fetchServer(params);
  });

  ipcMain.handle('fetch-servers', async (_, params: Types.MainServiceQuery<'/servers'>) => {
    return await fetchServers(params);
  });

  ipcMain.handle('fetch-recent-servers', async (_, params: Types.MainServiceQuery<'/servers/recent'>) => {
    return await fetchRecentServers(params);
  });

  ipcMain.handle('fetch-joined-servers', async (_, params: Types.MainServiceQuery<'/servers/joined'>) => {
    return await fetchJoinedServers(params);
  });

  ipcMain.handle('fetch-favorite-servers', async (_, params: Types.MainServiceQuery<'/servers/favorite'>) => {
    return await fetchFavoriteServers(params);
  });

  ipcMain.handle('fetch-server-members', async (_, params: Types.MainServiceQuery<'/server-members'>) => {
    return await fetchServerMembers(params);
  });

  ipcMain.handle('fetch-server-online-members', async (_, params: Types.MainServiceQuery<'/server-online-members'>) => {
    return await fetchServerOnlineMembers(params);
  });

  ipcMain.handle('fetch-channel', async (_, params: Types.MainServiceQuery<'/channel'>) => {
    return await fetchChannel(params);
  });

  ipcMain.handle('fetch-channels', async (_, params: Types.MainServiceQuery<'/channels'>) => {
    return await fetchChannels(params);
  });

  ipcMain.handle('fetch-channel-members', async (_, params: Types.MainServiceQuery<'/channel-members'>) => {
    return await fetchChannelMembers(params);
  });

  ipcMain.handle('fetch-member', async (_, params: Types.MainServiceQuery<'/member'>) => {
    return await fetchMember(params);
  });

  ipcMain.handle('fetch-member-application', async (_, params: Types.MainServiceQuery<'/member-application'>) => {
    return await fetchMemberApplication(params);
  });

  ipcMain.handle('fetch-member-applications', async (_, params: Types.MainServiceQuery<'/member-applications'>) => {
    return await fetchMemberApplications(params);
  });

  ipcMain.handle('fetch-member-invitation', async (_, params: Types.MainServiceQuery<'/member-invitation'>) => {
    return await fetchMemberInvitation(params);
  });

  ipcMain.handle('fetch-member-invitations', async (_, params: Types.MainServiceQuery<'/member-invitations'>) => {
    return await fetchMemberInvitations(params);
  });

  ipcMain.handle('fetch-notifications', async (_, params: Types.MainServiceQuery<'/notifications'>) => {
    return await fetchNotifications(params);
  });

  ipcMain.handle('fetch-announcements', async (_, params: Types.MainServiceQuery<'/announcements'>) => {
    return await fetchAnnouncements(params);
  });

  ipcMain.handle('fetch-recommend-servers', async (_, params: Types.MainServiceQuery<'/recommend-servers'>) => {
    return await fetchRecommendServers(params);
  });

  ipcMain.handle('fetch-direct-messages', async (_, params: Types.MainServiceQuery<'/direct-messages'>) => {
    return await fetchDirectMessages(params);
  });

  ipcMain.handle('fetch-channel-messages', async (_, params: Types.MainServiceQuery<'/channel-messages'>) => {
    return await fetchChannelMessages(params);
  });

  ipcMain.handle('create-attachments', async (_, params: Types.MainServiceBody<'/attachments/create'>) => {
    return await createAttachments(params);
  });

  ipcMain.handle('upload-image', async (_, params: UploadImageParams) => {
    return await uploadImage(params);
  });

  ipcMain.handle('search-server', async (_, params: Types.MainServiceQuery<'/server/search'>) => {
    return await searchServer(params);
  });

  ipcMain.handle('search-user', async (_, params: Types.MainServiceQuery<'/user/search'>) => {
    return await searchUser(params);
  });

  ipcMain.handle('fetch-countries', async () => {
    return await fetchCountries();
  });

  ipcMain.handle('fetch-staff-list', async () => {
    return await fetchStaffList();
  });
}

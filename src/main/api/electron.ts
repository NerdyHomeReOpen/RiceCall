import { ipcMain } from 'electron';

import { getToken } from '@/api';

import { toIpcResult } from '@/utils/ipc-result';

import type * as Types from '@/types';

import {
  fetchUser,
  fetchFriend,
  fetchFriends,
  fetchFriendActivities,
  fetchFriendGroup,
  fetchFriendGroups,
  fetchFriendApplication,
  fetchFriendApplications,
  fetchServer,
  fetchServers,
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
  uploadImage,
  searchServer,
  searchUser,
} from './requests';

export function registerApiHandlers(): void {
  ipcMain.handle('fetch-user', async (_, params: { userId: string }) => {
    return await toIpcResult(() => fetchUser(params));
  });

  // Reloads the signed-in user, so Main Service answers MyUser.
  ipcMain.handle('fetch-user-hot-reload', async (_, params: { userId: string }) => {
    return await toIpcResult(async () => (getToken() ? ((await fetchUser(params)) as Types.MyUser | null) : null));
  });

  ipcMain.handle('fetch-friend', async (_, params: { userId: string; targetId: string }) => {
    return await toIpcResult(() => fetchFriend(params));
  });

  ipcMain.handle('fetch-friends', async (_, params: { userId: string }) => {
    return await toIpcResult(() => fetchFriends(params));
  });

  ipcMain.handle('fetch-friend-activities', async (_, params: { userId: string }) => {
    return await toIpcResult(() => fetchFriendActivities(params));
  });

  ipcMain.handle('fetch-friend-group', async (_, params: { userId: string; friendGroupId: string }) => {
    return await toIpcResult(() => fetchFriendGroup(params));
  });

  ipcMain.handle('fetch-friend-groups', async (_, params: { userId: string }) => {
    return await toIpcResult(() => fetchFriendGroups(params));
  });

  ipcMain.handle('fetch-friend-application', async (_, params: { receiverId: string; senderId: string }) => {
    return await toIpcResult(() => fetchFriendApplication(params));
  });

  ipcMain.handle('fetch-friend-applications', async (_, params: { receiverId: string }) => {
    return await toIpcResult(() => fetchFriendApplications(params));
  });

  ipcMain.handle('fetch-server', async (_, params: { userId?: string; serverId: string }) => {
    return await toIpcResult(() => fetchServer(params));
  });

  ipcMain.handle('fetch-servers', async (_, params: { userId: string }) => {
    return await toIpcResult(() => fetchServers(params));
  });

  ipcMain.handle('fetch-server-members', async (_, params: { serverId: string }) => {
    return await toIpcResult(() => fetchServerMembers(params));
  });

  ipcMain.handle('fetch-server-online-members', async (_, params: { serverId: string }) => {
    return await toIpcResult(() => fetchServerOnlineMembers(params));
  });

  ipcMain.handle('fetch-channel', async (_, params: { userId: string; serverId: string; channelId: string }) => {
    return await toIpcResult(() => fetchChannel(params));
  });

  ipcMain.handle('fetch-channels', async (_, params: { userId: string; serverId: string }) => {
    return await toIpcResult(() => fetchChannels(params));
  });

  ipcMain.handle('fetch-channel-members', async (_, params: { serverId: string; channelId: string }) => {
    return await toIpcResult(() => fetchChannelMembers(params));
  });

  ipcMain.handle('fetch-member', async (_, params: { userId: string; serverId: string }) => {
    return await toIpcResult(() => fetchMember(params));
  });

  ipcMain.handle('fetch-member-application', async (_, params: { userId: string; serverId: string }) => {
    return await toIpcResult(() => fetchMemberApplication(params));
  });

  ipcMain.handle('fetch-member-applications', async (_, params: { serverId: string }) => {
    return await toIpcResult(() => fetchMemberApplications(params));
  });

  ipcMain.handle('fetch-member-invitation', async (_, params: { receiverId: string; serverId: string }) => {
    return await toIpcResult(() => fetchMemberInvitation(params));
  });

  ipcMain.handle('fetch-member-invitations', async (_, params: { receiverId: string }) => {
    return await toIpcResult(() => fetchMemberInvitations(params));
  });

  ipcMain.handle('fetch-notifications', async (_, params: { region: string }) => {
    return await toIpcResult(() => fetchNotifications(params));
  });

  ipcMain.handle('fetch-announcements', async (_, params: { region: string }) => {
    return await toIpcResult(() => fetchAnnouncements(params));
  });

  ipcMain.handle('fetch-recommend-servers', async (_, params: { region: string }) => {
    return await toIpcResult(() => fetchRecommendServers(params));
  });

  ipcMain.handle('fetch-direct-messages', async (_, params: { targetId: string; page: number; sinceMs?: number; keyword?: string }) => {
    return await toIpcResult(() => fetchDirectMessages(params));
  });

  ipcMain.handle('fetch-channel-messages', async (_, params: { serverId: string; channelId: string; page: number; sinceMs?: number; keyword?: string }) => {
    return await toIpcResult(() => fetchChannelMessages(params));
  });

  ipcMain.handle('upload-image', async (_, params: { folder: string; imageName: string; imageUint8Array: Uint8Array; targetServerId?: string; targetChannelId?: string }) => {
    return await toIpcResult(() => uploadImage(params));
  });

  ipcMain.handle('search-server', async (_, params: { query: string }) => {
    return await toIpcResult(() => searchServer(params));
  });

  ipcMain.handle('search-user', async (_, params: { query: string }) => {
    return await toIpcResult(() => searchUser(params));
  });
}

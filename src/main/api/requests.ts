import type * as Types from '@/types';

import { post, get } from '@/api';

type UploadImageParams = {
  folder: string;
  imageName: string;
  imageUint8Array: Uint8Array;
  targetServerId?: string;
  targetChannelId?: string;
};

export async function fetchUser(params: Types.HttpQuery<'/user'>): Promise<Types.HttpData<'/user'> | null> {
  return await get('/user', params);
}

export async function fetchUserSettings(params: Types.HttpQuery<'/user'>): Promise<Types.HttpData<'/user'> | null> {
  return await get('/user', params);
}

export async function fetchFriend(params: Types.HttpQuery<'/friend'>): Promise<Types.HttpData<'/friend'> | null> {
  return await get('/friend', params);
}

export async function fetchFriends(params: Types.HttpQuery<'/friends'>): Promise<Types.HttpData<'/friends'>> {
  return (await get('/friends', params)) ?? [];
}

export async function fetchFriendActivities(params: Types.HttpQuery<'/friend-activities'>): Promise<Types.HttpData<'/friend-activities'>> {
  return (await get('/friend-activities', params)) ?? [];
}

export async function fetchFriendGroup(params: Types.HttpQuery<'/friend-group'>): Promise<Types.HttpData<'/friend-group'> | null> {
  return await get('/friend-group', params);
}

export async function fetchFriendGroups(params: Types.HttpQuery<'/friend-groups'>): Promise<Types.HttpData<'/friend-groups'>> {
  return (await get('/friend-groups', params)) ?? [];
}

export async function fetchFriendApplication(params: Types.HttpQuery<'/friend-application'>): Promise<Types.HttpData<'/friend-application'> | null> {
  return await get('/friend-application', params);
}

export async function fetchFriendApplications(params: Types.HttpQuery<'/friend-applications'>): Promise<Types.HttpData<'/friend-applications'>> {
  return (await get('/friend-applications', params)) ?? [];
}

export async function fetchServer(params: Types.HttpQuery<'/server'>): Promise<Types.HttpData<'/server'> | null> {
  return await get('/server', params);
}

export async function fetchServers(params: Types.HttpQuery<'/servers'>): Promise<Types.HttpData<'/servers'>> {
  return (await get('/servers', params)) ?? [];
}

export async function fetchServerMembers(params: Types.HttpQuery<'/server-members'>): Promise<Types.HttpData<'/server-members'>> {
  return (await get('/server-members', params)) ?? [];
}

export async function fetchServerOnlineMembers(params: Types.HttpQuery<'/server-online-members'>): Promise<Types.HttpData<'/server-online-members'>> {
  return (await get('/server-online-members', params)) ?? [];
}

export async function fetchChannel(params: Types.HttpQuery<'/channel'>): Promise<Types.HttpData<'/channel'> | null> {
  return await get('/channel', params);
}

export async function fetchChannels(params: Types.HttpQuery<'/channels'>): Promise<Types.HttpData<'/channels'>> {
  return (await get('/channels', params)) ?? [];
}

export async function fetchChannelMembers(params: Types.HttpQuery<'/channel-members'>): Promise<Types.HttpData<'/channel-members'>> {
  return (await get('/channel-members', params)) ?? [];
}

export async function fetchMember(params: Types.HttpQuery<'/member'>): Promise<Types.HttpData<'/member'> | null> {
  return await get('/member', params);
}

export async function fetchMemberApplication(params: Types.HttpQuery<'/member-application'>): Promise<Types.HttpData<'/member-application'> | null> {
  return await get('/member-application', params);
}

export async function fetchMemberApplications(params: Types.HttpQuery<'/member-applications'>): Promise<Types.HttpData<'/member-applications'>> {
  return (await get('/member-applications', params)) ?? [];
}

export async function fetchMemberInvitation(params: Types.HttpQuery<'/member-invitation'>): Promise<Types.HttpData<'/member-invitation'> | null> {
  return await get('/member-invitation', params);
}

export async function fetchMemberInvitations(params: Types.HttpQuery<'/member-invitations'>): Promise<Types.HttpData<'/member-invitations'>> {
  return (await get('/member-invitations', params)) ?? [];
}

export async function fetchNotifications(params: Types.HttpQuery<'/notifications'>): Promise<Types.HttpData<'/notifications'>> {
  return (await get('/notifications', params)) ?? [];
}

export async function fetchAnnouncements(params: Types.HttpQuery<'/announcements'>): Promise<Types.HttpData<'/announcements'>> {
  return (await get('/announcements', params)) ?? [];
}

export async function fetchRecommendServers(params: Types.HttpQuery<'/recommend-servers'>): Promise<Types.HttpData<'/recommend-servers'>> {
  return (await get('/recommend-servers', params)) ?? [];
}

export async function fetchDirectMessages(params: Types.HttpQuery<'/direct-messages'>): Promise<Types.HttpData<'/direct-messages'> | null> {
  return await get('/direct-messages', params);
}

export async function fetchChannelMessages(params: Types.HttpQuery<'/channel-messages'>): Promise<Types.HttpData<'/channel-messages'> | null> {
  return await get('/channel-messages', params);
}

export async function uploadImage(params: UploadImageParams): Promise<Types.HttpData<'/upload/image'> | null> {
  const form = new FormData();
  form.append('folder', params.folder);
  form.append('imageName', params.imageName);
  if (params.targetServerId) form.append('targetServerId', params.targetServerId);
  if (params.targetChannelId) form.append('targetChannelId', params.targetChannelId);
  form.append('image', new Blob([params.imageUint8Array as unknown as ArrayBuffer], { type: 'image/webp' }), `${params.imageName}.webp`);
  return await post('/upload/image', form);
}

export async function searchServer(params: Types.HttpQuery<'/server/search'>): Promise<Types.HttpData<'/server/search'>> {
  return (await get('/server/search', params)) ?? [];
}

export async function searchUser(params: Types.HttpQuery<'/user/search'>): Promise<Types.HttpData<'/user/search'>> {
  return (await get('/user/search', params)) ?? [];
}

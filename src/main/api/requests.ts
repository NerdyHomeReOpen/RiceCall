import type * as Types from '@/types';

import { post, get } from '@/api';

type UploadImageParams = {
  folder: string;
  imageName: string;
  imageUint8Array: Uint8Array;
  targetServerId?: string;
  targetChannelId?: string;
};

export async function fetchUser(params: Types.MainServiceQuery<'/user'>): Promise<Types.MainServiceData<'/user'>> {
  return (await get('/user', params)).data;
}

export async function fetchUserSetting(params: Types.MainServiceQuery<'/user-setting'>): Promise<Types.MainServiceData<'/user-setting'>> {
  return (await get('/user-setting', params)).data;
}

export async function fetchFriend(params: Types.MainServiceQuery<'/friend'>): Promise<Types.MainServiceData<'/friend'>> {
  return (await get('/friend', params)).data;
}

export async function fetchFriends(params: Types.MainServiceQuery<'/friends'>): Promise<Types.MainServiceData<'/friends'>> {
  return (await get('/friends', params)).data;
}

export async function fetchFriendActivities(params: Types.MainServiceQuery<'/friend-activities'>): Promise<Types.MainServiceData<'/friend-activities'>> {
  return (await get('/friend-activities', params)).data;
}

export async function fetchFriendGroup(params: Types.MainServiceQuery<'/friend-group'>): Promise<Types.MainServiceData<'/friend-group'>> {
  return (await get('/friend-group', params)).data;
}

export async function fetchFriendGroups(params: Types.MainServiceQuery<'/friend-groups'>): Promise<Types.MainServiceData<'/friend-groups'>> {
  return (await get('/friend-groups', params)).data;
}

export async function fetchFriendApplication(params: Types.MainServiceQuery<'/friend-application'>): Promise<Types.MainServiceData<'/friend-application'>> {
  return (await get('/friend-application', params)).data;
}

export async function fetchFriendApplications(params: Types.MainServiceQuery<'/friend-applications'>): Promise<Types.MainServiceData<'/friend-applications'>> {
  return (await get('/friend-applications', params)).data;
}

// With the operator's own userId Main Service answers MyServer; without userId it answers Server.
export async function fetchServer(params: { userId: string; serverId: string }): Promise<Types.MyServer | null>;

export async function fetchServer(params: { serverId: string }): Promise<Types.Server | null>;

export async function fetchServer(params: Types.MainServiceQuery<'/server'>): Promise<Types.MainServiceData<'/server'>> {
  return (await get('/server', params)).data;
}

export async function fetchServers(params: Types.MainServiceQuery<'/servers'>): Promise<Types.MainServiceData<'/servers'>> {
  return (await get('/servers', params)).data;
}

export async function fetchSharedServers(params: Types.MainServiceQuery<'/shared-servers'>): Promise<Types.MainServiceData<'/shared-servers'>> {
  return (await get('/shared-servers', params)).data;
}

export async function fetchServerMembers(params: Types.MainServiceQuery<'/server-members'>): Promise<Types.MainServiceData<'/server-members'>> {
  return (await get('/server-members', params)).data;
}

export async function fetchServerOnlineMembers(params: Types.MainServiceQuery<'/server-online-members'>): Promise<Types.MainServiceData<'/server-online-members'>> {
  return (await get('/server-online-members', params)).data;
}

export async function fetchChannel(params: Types.MainServiceQuery<'/channel'>): Promise<Types.MainServiceData<'/channel'>> {
  return (await get('/channel', params)).data;
}

export async function fetchChannels(params: Types.MainServiceQuery<'/channels'>): Promise<Types.MainServiceData<'/channels'>> {
  return (await get('/channels', params)).data;
}

export async function fetchChannelMembers(params: Types.MainServiceQuery<'/channel-members'>): Promise<Types.MainServiceData<'/channel-members'>> {
  return (await get('/channel-members', params)).data;
}

export async function fetchMember(params: Types.MainServiceQuery<'/member'>): Promise<Types.MainServiceData<'/member'>> {
  return (await get('/member', params)).data;
}

export async function fetchMemberApplication(params: Types.MainServiceQuery<'/member-application'>): Promise<Types.MainServiceData<'/member-application'>> {
  return (await get('/member-application', params)).data;
}

export async function fetchMemberApplications(params: Types.MainServiceQuery<'/member-applications'>): Promise<Types.MainServiceData<'/member-applications'>> {
  return (await get('/member-applications', params)).data;
}

export async function fetchMemberInvitation(params: Types.MainServiceQuery<'/member-invitation'>): Promise<Types.MainServiceData<'/member-invitation'>> {
  return (await get('/member-invitation', params)).data;
}

export async function fetchMemberInvitations(params: Types.MainServiceQuery<'/member-invitations'>): Promise<Types.MainServiceData<'/member-invitations'>> {
  return (await get('/member-invitations', params)).data;
}

export async function fetchNotifications(params: Types.MainServiceQuery<'/notifications'>): Promise<Types.MainServiceData<'/notifications'>> {
  return (await get('/notifications', params)).data;
}

export async function fetchAnnouncements(params: Types.MainServiceQuery<'/announcements'>): Promise<Types.MainServiceData<'/announcements'>> {
  return (await get('/announcements', params)).data;
}

export async function fetchRecommendServers(params: Types.MainServiceQuery<'/recommend-servers'>): Promise<Types.MainServiceData<'/recommend-servers'>> {
  return (await get('/recommend-servers', params)).data;
}

export async function fetchDirectMessages(params: Types.MainServiceQuery<'/direct-messages'>): Promise<Types.MainServiceData<'/direct-messages'>> {
  return (await get('/direct-messages', params)).data;
}

export async function fetchChannelMessages(params: Types.MainServiceQuery<'/channel-messages'>): Promise<Types.MainServiceData<'/channel-messages'>> {
  return (await get('/channel-messages', params)).data;
}

export async function uploadImage(params: UploadImageParams): Promise<Types.MainServiceData<'/upload/image'>> {
  const form = new FormData();
  form.append('folder', params.folder);
  form.append('imageName', params.imageName);
  if (params.targetServerId) form.append('targetServerId', params.targetServerId);
  if (params.targetChannelId) form.append('targetChannelId', params.targetChannelId);
  form.append('image', new Blob([params.imageUint8Array as unknown as ArrayBuffer], { type: 'image/webp' }), `${params.imageName}.webp`);
  return (await post('/upload/image', form)).data;
}

export async function searchServer(params: Types.MainServiceQuery<'/server/search'>): Promise<Types.MainServiceData<'/server/search'>> {
  return (await get('/server/search', params)).data;
}

export async function searchUser(params: Types.MainServiceQuery<'/user/search'>): Promise<Types.MainServiceData<'/user/search'>> {
  return (await get('/user/search', params)).data;
}

import type { ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import { getToken, post, get } from '@/api';
import { getCountries, getStaffList } from '@/api/static-json';

import { getTokenUserId } from '@/utils/token';

// Every member of a large group, over a slow connection.
const MEMBER_LIST_OPTIONS = { timeoutMs: 60_000, isTimeoutFinal: true };

export type UploadImageParams = {
  folder: string;
  imageName: string;
  imageUint8Array: Uint8Array;
  targetServerId?: string;
  targetChannelId?: string;
};

export async function fetchUser(params: Types.MainServiceQuery<'/user'>): Promise<ApiResult<Types.MainServiceData<'/user'>>> {
  return await get('/user', params);
}

// The signed-in user, whom Main Service answers with MyUser; null when nobody is logged in.
export async function fetchMyUser(): Promise<ApiResult<Types.MyUser | null>> {
  const token = getToken();
  if (!token) return { ok: true, data: null };
  const userId = getTokenUserId(token);
  if (!userId) return { ok: false, error: { status: 401, message: 'message:login-required' } };
  const result = (await fetchUser({ userId })) as ApiResult<Types.MyUser | null>;
  if (result.ok && !result.data) return { ok: false, error: { status: 404, message: 'message:data-not-found' } };
  return result;
}

export async function fetchUserSetting(params: Types.MainServiceQuery<'/user-setting'>): Promise<ApiResult<Types.MainServiceData<'/user-setting'>>> {
  return await get('/user-setting', params);
}

export async function fetchFriend(params: Types.MainServiceQuery<'/friend'>): Promise<ApiResult<Types.MainServiceData<'/friend'>>> {
  return await get('/friend', params);
}

export async function fetchFriends(params: Types.MainServiceQuery<'/friends'>): Promise<ApiResult<Types.MainServiceData<'/friends'>>> {
  return await get('/friends', params);
}

export async function fetchFriendActivities(params: Types.MainServiceQuery<'/friend-activities'>): Promise<ApiResult<Types.MainServiceData<'/friend-activities'>>> {
  return await get('/friend-activities', params);
}

export async function fetchFriendGroup(params: Types.MainServiceQuery<'/friend-group'>): Promise<ApiResult<Types.MainServiceData<'/friend-group'>>> {
  return await get('/friend-group', params);
}

export async function fetchFriendGroups(params: Types.MainServiceQuery<'/friend-groups'>): Promise<ApiResult<Types.MainServiceData<'/friend-groups'>>> {
  return await get('/friend-groups', params);
}

export async function fetchFriendApplication(params: Types.MainServiceQuery<'/friend-application'>): Promise<ApiResult<Types.MainServiceData<'/friend-application'>>> {
  return await get('/friend-application', params);
}

export async function fetchFriendApplications(params: Types.MainServiceQuery<'/friend-applications'>): Promise<ApiResult<Types.MainServiceData<'/friend-applications'>>> {
  return await get('/friend-applications', params);
}

// With the operator's own userId Main Service answers MyServer; without userId it answers Server.
export async function fetchServer(params: { userId: string; serverId: string }): Promise<ApiResult<Types.MyServer | null>>;

export async function fetchServer(params: { serverId: string }): Promise<ApiResult<Types.Server | null>>;

export async function fetchServer(params: Types.MainServiceQuery<'/server'>): Promise<ApiResult<Types.MainServiceData<'/server'>>> {
  return await get('/server', params);
}

export async function fetchServers(params: Types.MainServiceQuery<'/servers'>): Promise<ApiResult<Types.MainServiceData<'/servers'>>> {
  return await get('/servers', params);
}

export async function fetchRecentServers(params: Types.MainServiceQuery<'/servers/recent'>): Promise<ApiResult<Types.MainServiceData<'/servers/recent'>>> {
  return await get('/servers/recent', params);
}

export async function fetchJoinedServers(params: Types.MainServiceQuery<'/servers/joined'>): Promise<ApiResult<Types.MainServiceData<'/servers/joined'>>> {
  return await get('/servers/joined', params);
}

export async function fetchFavoriteServers(params: Types.MainServiceQuery<'/servers/favorite'>): Promise<ApiResult<Types.MainServiceData<'/servers/favorite'>>> {
  return await get('/servers/favorite', params);
}

export async function fetchServerMembers(params: Types.MainServiceQuery<'/server-members'>): Promise<ApiResult<Types.MainServiceData<'/server-members'>>> {
  return await get('/server-members', params, MEMBER_LIST_OPTIONS);
}

export async function fetchServerOnlineMembers(params: Types.MainServiceQuery<'/server-online-members'>): Promise<ApiResult<Types.MainServiceData<'/server-online-members'>>> {
  return await get('/server-online-members', params);
}

export async function fetchChannel(params: Types.MainServiceQuery<'/channel'>): Promise<ApiResult<Types.MainServiceData<'/channel'>>> {
  return await get('/channel', params);
}

export async function fetchChannels(params: Types.MainServiceQuery<'/channels'>): Promise<ApiResult<Types.MainServiceData<'/channels'>>> {
  return await get('/channels', params);
}

export async function fetchChannelMembers(params: Types.MainServiceQuery<'/channel-members'>): Promise<ApiResult<Types.MainServiceData<'/channel-members'>>> {
  return await get('/channel-members', params, MEMBER_LIST_OPTIONS);
}

export async function fetchMember(params: Types.MainServiceQuery<'/member'>): Promise<ApiResult<Types.MainServiceData<'/member'>>> {
  return await get('/member', params);
}

export async function fetchMemberApplication(params: Types.MainServiceQuery<'/member-application'>): Promise<ApiResult<Types.MainServiceData<'/member-application'>>> {
  return await get('/member-application', params);
}

export async function fetchMemberApplications(params: Types.MainServiceQuery<'/member-applications'>): Promise<ApiResult<Types.MainServiceData<'/member-applications'>>> {
  return await get('/member-applications', params);
}

export async function fetchMemberInvitation(params: Types.MainServiceQuery<'/member-invitation'>): Promise<ApiResult<Types.MainServiceData<'/member-invitation'>>> {
  return await get('/member-invitation', params);
}

export async function fetchMemberInvitations(params: Types.MainServiceQuery<'/member-invitations'>): Promise<ApiResult<Types.MainServiceData<'/member-invitations'>>> {
  return await get('/member-invitations', params);
}

export async function fetchNotifications(params: Types.MainServiceQuery<'/notifications'>): Promise<ApiResult<Types.MainServiceData<'/notifications'>>> {
  return await get('/notifications', params);
}

export async function fetchAnnouncements(params: Types.MainServiceQuery<'/announcements'>): Promise<ApiResult<Types.MainServiceData<'/announcements'>>> {
  return await get('/announcements', params);
}

export async function fetchRecommendServers(params: Types.MainServiceQuery<'/recommend-servers'>): Promise<ApiResult<Types.MainServiceData<'/recommend-servers'>>> {
  return await get('/recommend-servers', params);
}

export async function fetchDirectMessages(params: Types.MainServiceQuery<'/direct-messages'>): Promise<ApiResult<Types.MainServiceData<'/direct-messages'>>> {
  return await get('/direct-messages', params);
}

export async function fetchChannelMessages(params: Types.MainServiceQuery<'/channel-messages'>): Promise<ApiResult<Types.MainServiceData<'/channel-messages'>>> {
  return await get('/channel-messages', params);
}

export async function createAttachments(params: Types.MainServiceBody<'/attachments/create'>): Promise<ApiResult<Types.MainServiceData<'/attachments/create'>>> {
  return await post('/attachments/create', params);
}

export async function uploadImage(params: UploadImageParams): Promise<ApiResult<Types.MainServiceData<'/upload/image'>>> {
  const form = new FormData();
  form.append('folder', params.folder);
  form.append('imageName', params.imageName);
  if (params.targetServerId) form.append('targetServerId', params.targetServerId);
  if (params.targetChannelId) form.append('targetChannelId', params.targetChannelId);
  form.append('image', new Blob([params.imageUint8Array as unknown as ArrayBuffer], { type: 'image/webp' }), `${params.imageName}.webp`);
  return await post('/upload/image', form);
}

export async function searchServer(params: Types.MainServiceQuery<'/server/search'>): Promise<ApiResult<Types.MainServiceData<'/server/search'>>> {
  return await get('/server/search', params);
}

export async function searchUser(params: Types.MainServiceQuery<'/user/search'>): Promise<ApiResult<Types.MainServiceData<'/user/search'>>> {
  return await get('/user/search', params);
}

export async function fetchCountries(): Promise<ApiResult<string[]>> {
  return await getCountries();
}

export async function fetchStaffList(): Promise<ApiResult<Types.Staff[]>> {
  return await getStaffList();
}

import type * as Types from '@/types';

import { post, get } from '@/api';

type FetchUserParams = {
  userId: string;
};

type FetchUserSettingsParams = {
  userId: string;
};

type FetchFriendParams = {
  userId: string;
  targetId: string;
};

type FetchFriendsParams = {
  userId: string;
};

type FetchFriendActivitiesParams = {
  userId: string;
};

type FetchFriendGroupParams = {
  userId: string;
  friendGroupId: string;
};

type FetchFriendGroupsParams = {
  userId: string;
};

type FetchFriendApplicationParams = {
  receiverId: string;
  senderId: string;
};

type FetchFriendApplicationsParams = {
  receiverId: string;
};

type FetchServerParams = {
  userId: string;
  serverId: string;
};

type FetchServersParams = {
  userId: string;
};

type FetchServerMembersParams = {
  serverId: string;
};

type FetchServerOnlineMembersParams = {
  serverId: string;
};

type FetchChannelParams = {
  userId: string;
  serverId: string;
  channelId: string;
};

type FetchChannelsParams = {
  userId: string;
  serverId: string;
};

type FetchChannelMembersParams = {
  serverId: string;
  channelId: string;
};

type FetchMemberParams = {
  userId: string;
  serverId: string;
  channelId?: string;
};

type FetchMemberApplicationParams = {
  userId: string;
  serverId: string;
};

type FetchMemberApplicationsParams = {
  serverId: string;
};

type FetchMemberInvitationParams = {
  receiverId: string;
  serverId: string;
};

type FetchMemberInvitationsParams = {
  receiverId: string;
};

type FetchNotificationsParams = {
  region: string;
};

type FetchAnnouncementsParams = {
  region: string;
};

type FetchRecommendServersParams = {
  region: string;
};

// page 1 is the newest.
type HistoryFilter = { page: number; sinceMs?: number; keyword?: string };

type FetchDirectMessagesParams = HistoryFilter & { targetId: string };
type FetchChannelMessagesParams = HistoryFilter & { serverId: string; channelId: string };

type UploadImageParams = {
  folder: string;
  imageName: string;
  imageUnit8Array: Uint8Array;
  targetServerId?: string;
  targetChannelId?: string;
};

type SearchServerParams = {
  query: string;
};

type SearchUserParams = {
  query: string;
};

function historySearch(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') search.set(key, String(value));
  return search.toString();
}

export async function fetchUser(params: FetchUserParams): Promise<Types.User | null> {
  return await get(`/user?${new URLSearchParams(params).toString()}`);
}

export async function fetchUserSettings(params: FetchUserSettingsParams): Promise<Types.UserSetting | null> {
  return await get(`/user?${new URLSearchParams(params).toString()}`);
}

export async function fetchFriend(params: FetchFriendParams): Promise<Types.Friend | null> {
  return await get(`/friend?${new URLSearchParams(params).toString()}`);
}

export async function fetchFriends(params: FetchFriendsParams): Promise<Types.Friend[]> {
  return (await get(`/friends?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchFriendActivities(params: FetchFriendActivitiesParams): Promise<Types.FriendActivity[]> {
  return (await get(`/friend-activities?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchFriendGroup(params: FetchFriendGroupParams): Promise<Types.FriendGroup | null> {
  return await get(`/friend-group?${new URLSearchParams(params).toString()}`);
}

export async function fetchFriendGroups(params: FetchFriendGroupsParams): Promise<Types.FriendGroup[]> {
  return (await get(`/friend-groups?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchFriendApplication(params: FetchFriendApplicationParams): Promise<Types.FriendApplication | null> {
  return await get(`/friend-application?${new URLSearchParams(params).toString()}`);
}

export async function fetchFriendApplications(params: FetchFriendApplicationsParams): Promise<Types.FriendApplication[]> {
  return (await get(`/friend-applications?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchServer(params: FetchServerParams): Promise<Types.Server | null> {
  return await get(`/server?${new URLSearchParams(params).toString()}`);
}

export async function fetchServers(params: FetchServersParams): Promise<Types.Server[]> {
  return (await get(`/servers?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchServerMembers(params: FetchServerMembersParams): Promise<Types.Member[]> {
  return (await get(`/server-members?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchServerOnlineMembers(params: FetchServerOnlineMembersParams): Promise<Types.OnlineMember[]> {
  return (await get(`/server-online-members?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchChannel(params: FetchChannelParams): Promise<Types.Channel | null> {
  return await get(`/channel?${new URLSearchParams(params).toString()}`);
}

export async function fetchChannels(params: FetchChannelsParams): Promise<Types.Channel[]> {
  return (await get(`/channels?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchChannelMembers(params: FetchChannelMembersParams): Promise<Types.Member[]> {
  return (await get(`/channel-members?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchMember(params: FetchMemberParams): Promise<Types.Member | null> {
  return await get(`/member?${new URLSearchParams(params).toString()}`);
}

export async function fetchMemberApplication(params: FetchMemberApplicationParams): Promise<Types.MemberApplication | null> {
  return await get(`/member-application?${new URLSearchParams(params).toString()}`);
}

export async function fetchMemberApplications(params: FetchMemberApplicationsParams): Promise<Types.MemberApplication[]> {
  return (await get(`/member-applications?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchMemberInvitation(params: FetchMemberInvitationParams): Promise<Types.MemberInvitation | null> {
  return await get(`/member-invitation?${new URLSearchParams(params).toString()}`);
}

export async function fetchMemberInvitations(params: FetchMemberInvitationsParams): Promise<Types.MemberInvitation[]> {
  return (await get(`/member-invitations?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchNotifications(params: FetchNotificationsParams): Promise<Types.Notification[]> {
  return (await get(`/notifications?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchAnnouncements(params: FetchAnnouncementsParams): Promise<Types.Announcement[]> {
  return (await get(`/announcements?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchRecommendServers(params: FetchRecommendServersParams): Promise<Types.RecommendServer[]> {
  return (await get(`/recommend-servers?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function fetchDirectMessages(params: FetchDirectMessagesParams): Promise<Types.HistoryPage | null> {
  return await get(`/direct-messages?${historySearch(params)}`);
}

export async function fetchChannelMessages(params: FetchChannelMessagesParams): Promise<Types.HistoryPage | null> {
  return await get(`/channel-messages?${historySearch(params)}`);
}

export async function uploadImage(params: UploadImageParams): Promise<{ imageName: string; imageUrl: string } | null> {
  const form = new FormData();
  form.append('folder', params.folder);
  form.append('imageName', params.imageName);
  if (params.targetServerId) form.append('targetServerId', params.targetServerId);
  if (params.targetChannelId) form.append('targetChannelId', params.targetChannelId);
  form.append('image', new Blob([params.imageUnit8Array as unknown as ArrayBuffer], { type: 'image/webp' }), `${params.imageName}.webp`);
  return await post('/upload/image', form);
}

export async function searchServer(params: SearchServerParams): Promise<Types.Server[]> {
  return (await get(`/server/search?${new URLSearchParams(params).toString()}`)) ?? [];
}

export async function searchUser(params: SearchUserParams): Promise<Types.User[]> {
  return (await get(`/user/search?${new URLSearchParams(params).toString()}`)) ?? [];
}

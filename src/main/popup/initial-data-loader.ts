import { ApiError, toApiFailure } from '@/shared/api-error';
import type { ApiResult } from '@/shared/http';

import type * as Types from '@/types';
import { Permission } from '@/types';

import Logger from '@/utils/logger';

import {
  fetchUser,
  fetchUserSetting,
  fetchFriend,
  fetchFriendGroup,
  fetchFriendApplication,
  fetchServer,
  fetchSharedServers,
  fetchServerMembers,
  fetchChannel,
  fetchChannels,
  fetchChannelMembers,
  fetchMember,
  fetchMemberApplication,
  fetchMemberApplications,
  fetchMemberInvitation,
} from '@/main/api/requests';

// Main Service answers a question about a record that does not exist with null.
function required<T>(value: T | null, message = 'message:data-not-found'): T {
  if (value === null) throw new ApiError({ status: 404, message });
  return value;
}

async function read<T>(request: Promise<ApiResult<T>>): Promise<T> {
  const result = await request;
  if (!result.ok) throw new ApiError(result.error);
  return result.data;
}

const initialDataLoader: Types.PopupLoaders = {
  applyMember: async ({ userId, serverId }: { userId: string; serverId: string }) => {
    const serverPromise = read(fetchServer({ userId, serverId }));
    const memberApplicationPromise = read(fetchMemberApplication({ userId, serverId }));
    const [server, memberApplication] = await Promise.all([serverPromise, memberApplicationPromise]);
    return { server: required(server, 'message:server-not-found'), memberApplication };
  },
  applyFriend: async ({ senderId, receiverId }: { senderId: string; receiverId: string }) => {
    const receiverPromise = read(fetchUser({ userId: receiverId }));
    const friendApplicationPromise = read(fetchFriendApplication({ senderId, receiverId }));
    const [receiver, friendApplication] = await Promise.all([receiverPromise, friendApplicationPromise]);
    return { receiver: required(receiver, 'message:user-not-found'), friendApplication };
  },
  blockMember: async ({ userId, serverId }: { userId: string; serverId: string }) => {
    const memberPromise = read(fetchMember({ userId, serverId }));
    const [member] = await Promise.all([memberPromise]);
    return { serverId, member: required(member) };
  },
  channelSetting: async ({ userId, serverId, channelId }: { userId: string; serverId: string; channelId: string }) => {
    const serverPromise = read(fetchServer({ userId, serverId }));
    const channelPromise = read(fetchChannel({ userId, serverId, channelId }));
    const channelMembersPromise = read(fetchChannelMembers({ serverId, channelId }));
    const [server, channel, channelMembers] = await Promise.all([serverPromise, channelPromise, channelMembersPromise]);
    return { server: required(server, 'message:server-not-found'), channel: required(channel, 'message:channel-not-found'), channelMembers };
  },
  createChannel: async ({ userId, serverId, channelId }: { userId: string; serverId: string; channelId?: string }) => {
    if (!channelId) return { parent: null };
    const parentPromise = read(fetchChannel({ userId, serverId, channelId }));
    const [parent] = await Promise.all([parentPromise]);
    return { parent };
  },
  directMessage: async ({ targetId }) => {
    const targetPromise = read(fetchUser({ userId: targetId }));
    const [target] = await Promise.all([targetPromise]);
    return { target: required(target, 'message:user-not-found') };
  },
  editChannelOrder: async ({ userId, serverId }: { userId: string; serverId: string }) => {
    const channelsPromise = read(fetchChannels({ userId, serverId }));
    const [channels] = await Promise.all([channelsPromise]);
    return { channels };
  },
  editChannelName: async ({ userId, serverId, channelId }: { userId: string; serverId: string; channelId: string }) => {
    const channelPromise = read(fetchChannel({ userId, serverId, channelId }));
    const [channel] = await Promise.all([channelPromise]);
    return { channel: required(channel, 'message:channel-not-found') };
  },
  editFriendNote: async ({ userId, targetId }: { userId: string; targetId: string }) => {
    const friendPromise = read(fetchFriend({ userId, targetId }));
    const [friend] = await Promise.all([friendPromise]);
    return { friend: required(friend) };
  },
  editFriendGroupName: async ({ userId, friendGroupId }: { userId: string; friendGroupId: string }) => {
    const friendGroupPromise = read(fetchFriendGroup({ userId, friendGroupId }));
    const [friendGroup] = await Promise.all([friendGroupPromise]);
    return { friendGroup: required(friendGroup) };
  },
  editNickname: async ({ userId, serverId }: { userId: string; serverId: string }) => {
    const memberPromise = read(fetchMember({ userId, serverId }));
    const [member] = await Promise.all([memberPromise]);
    return { member: required(member) };
  },
  inviteFriend: async ({ userId, serverId }: { userId: string; serverId: string }) => {
    const serverPromise = read(fetchServer({ userId, serverId }));
    const [server] = await Promise.all([serverPromise]);
    return { server: required(server, 'message:server-not-found') };
  },
  inviteMember: async ({ receiverId, serverId }: { receiverId: string; serverId: string }) => {
    const receiverMemberPromise = read(fetchMember({ userId: receiverId, serverId }));
    const memberInvitationPromise = read(fetchMemberInvitation({ receiverId, serverId }));
    const [receiverMember, memberInvitation] = await Promise.all([receiverMemberPromise, memberInvitationPromise]);
    return { receiverMember: required(receiverMember), memberInvitation };
  },
  kickMemberFromServer: async ({ userId, serverId }: { userId: string; serverId: string }) => {
    const memberPromise = read(fetchMember({ userId, serverId }));
    const [member] = await Promise.all([memberPromise]);
    return { member: required(member) };
  },
  // GET /channel only answers for the caller, so the channel is read as the operator and the member as the target.
  kickMemberFromChannel: async ({ userId, targetId, serverId, channelId }: { userId: string; targetId: string; serverId: string; channelId: string }) => {
    const memberPromise = read(fetchMember({ userId: targetId, serverId }));
    const channelPromise = read(fetchChannel({ userId, serverId, channelId }));
    const [member, channel] = await Promise.all([memberPromise, channelPromise]);
    return { channel: required(channel, 'message:channel-not-found'), member: required(member) };
  },
  memberApplicationSetting: async ({ userId, serverId }: { userId: string; serverId: string }) => {
    const serverPromise = read(fetchServer({ userId, serverId }));
    const [server] = await Promise.all([serverPromise]);
    return { server: required(server, 'message:server-not-found') };
  },
  serverApp: async ({ userId, serverId }: { userId: string; serverId: string }) => {
    const serverPromise = read(fetchServer({ userId, serverId }));
    const [server] = await Promise.all([serverPromise]);
    return { server: required(server, 'message:server-not-found') };
  },
  serverSetting: async ({ userId, serverId }: { userId: string; serverId: string }) => {
    const serverPromise = read(fetchServer({ userId, serverId }));
    const serverMembersPromise = read(fetchServerMembers({ serverId }));
    const [server, serverMembers] = await Promise.all([serverPromise, serverMembersPromise]);
    const currentServer = required(server, 'message:server-not-found');

    // Main Service shows a server's member applications to its admins only; anyone else views the server info without them.
    const memberApplications = currentServer.properties.serverPermissionLevel >= Permission.ServerAdmin ? await read(fetchMemberApplications({ serverId })) : [];

    return { server: currentServer, serverMembers, memberApplications };
  },
  systemSetting: async ({ userId }: { userId: string }) => {
    const userSettingsPromise = read(fetchUserSetting({ userId }));
    const [userSettings] = await Promise.all([userSettingsPromise]);
    return { userSettings: required(userSettings) };
  },
  userInfo: async ({ targetId }: { targetId: string }) => {
    const targetPromise = read(fetchUser({ userId: targetId }));
    const targetServersPromise = read(fetchSharedServers({ userId: targetId }));
    const [target, targetServers] = await Promise.all([targetPromise, targetServersPromise]);
    return { target: required(target, 'message:user-not-found'), targetServers: required(targetServers) };
  },
};

type Loader = (request: unknown) => Promise<object>;

function getLoader(type: Types.PopupType): Loader | null {
  return (initialDataLoader as Partial<Record<Types.PopupType, Loader>>)[type] ?? null;
}

// Any other popup shows what it was opened with.
export function hasLoader(type: Types.PopupType): boolean {
  return getLoader(type) !== null;
}

export async function loadPopupData<T extends Types.PopupType>(type: T, request: Types.PopupOpenData<T>, systemSettings: Types.SystemSettings): Promise<ApiResult<Types.PopupInitialData[T]>> {
  const loader = getLoader(type);
  if (!loader) return { ok: true, data: request as Types.PopupInitialData[T] };

  try {
    const loadedData = await loader(request);
    return { ok: true, data: { ...loadedData, ...request, systemSettings } as unknown as Types.PopupInitialData[T] };
  } catch (e) {
    new Logger('SYSTEM').error(`Loading ${type} popup data failed: ${e instanceof Error ? e.message : String(e)}`);

    // Anything but a failure of a request comes from an answer without the expected shape.
    return { ok: false, error: e instanceof ApiError ? e.failure : toApiFailure(0, null) };
  }
}

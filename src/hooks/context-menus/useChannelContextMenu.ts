import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { connectChannel, openChannelSetting, openCreateChannel, openEditChannelOrder, deleteChannel, openServerBroadcast, moveAllMembersToChannel, kickMembersFromServer, editServer } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseChannelContextMenuProps {
  user: Pick<Types.MyUser, 'userId' | 'globalPermissionLevel'>;
  currentServer: Pick<Types.MyServer, 'serverId' | 'properties' | 'lobbyId' | 'receptionLobbyId'>;
  currentChannel: Pick<Types.MyChannel, 'channelId' | 'properties'>;
  channel: Pick<Types.MyChannel, 'channelId' | 'properties' | 'categoryId' | 'visibility' | 'name' | 'isLobby'>;
  category?: Pick<Types.MyChannel, 'channelId' | 'properties'>;
  movableChannelMemberIds: string[];
  movableServerMemberIds: string[];
  canJoin: boolean;
  isPasswordNeeded: boolean;
}

export const useChannelContextMenu = ({
  channel,
  user,
  currentServer,
  currentChannel,
  movableChannelMemberIds,
  movableServerMemberIds,
  canJoin,
  isPasswordNeeded,
}: UseChannelContextMenuProps): Types.ContextMenuBuilder => {
  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, channel.properties.channelPermissionLevel);
  const currentPermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, currentChannel.properties.channelPermissionLevel);
  const isInChannel = currentChannel.channelId === channel.channelId;
  const isLobby = currentServer.lobbyId === channel.channelId;
  const isReceptionLobby = currentServer.receptionLobbyId === channel.channelId;
  const isPrivateChannel = channel.visibility === 'private';
  const isReadonlyChannel = channel.visibility === 'readonly';
  const isSubChannel = !!channel.categoryId;
  const canCreateChannel = effectivePermissionLevel >= Permission.ServerAdmin;
  const canCreateSubChannel = !isLobby && effectivePermissionLevel >= Permission.ChannelAdmin;
  const canDeleteChannel = !isLobby && (isSubChannel ? effectivePermissionLevel >= Permission.ChannelAdmin : effectivePermissionLevel >= Permission.ServerAdmin);
  const canBroadcast = effectivePermissionLevel >= Permission.ChannelMod;
  const canMoveAllMembersToChannel = !isInChannel && currentPermissionLevel >= Permission.ChannelMod && effectivePermissionLevel >= Permission.ChannelMod && movableChannelMemberIds.length > 0;
  const canEditChannelOrder = effectivePermissionLevel >= Permission.ServerAdmin;
  const canKickChannelMembersFromServer = movableChannelMemberIds.length > 0 && effectivePermissionLevel >= Permission.Staff;
  const canKickAllMembersFromServer = movableServerMemberIds.length > 0 && effectivePermissionLevel >= Permission.Staff;
  const canSetReceptionLobby = !isReceptionLobby && effectivePermissionLevel >= Permission.ServerAdmin;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addJoinChannelOption({ isShown: !isInChannel, isDisabled: !canJoin }, () => connectChannel(currentServer.serverId, channel, isPasswordNeeded))
        .addViewOrEditOption(() => openChannelSetting(user.userId, currentServer.serverId, channel.channelId))
        .addSeparator()
        .addCreateChannelOption({ isShown: canCreateChannel }, () => openCreateChannel(user.userId, currentServer.serverId))
        .addCreateSubChannelOption({ isShown: canCreateSubChannel }, () => openCreateChannel(user.userId, currentServer.serverId, channel.categoryId ?? channel.channelId))
        .addDeleteChannelOption({ isShown: canDeleteChannel }, () => deleteChannel(currentServer.serverId, channel.channelId, channel.name))
        .addSeparator()
        .addBroadcastOption({ isShown: canBroadcast }, () => openServerBroadcast(currentServer.serverId, channel.channelId))
        .addMoveAllMembersToChannelOption({ isShown: canMoveAllMembersToChannel }, () => moveAllMembersToChannel(movableChannelMemberIds, currentServer.serverId, currentChannel.channelId))
        .addEditChannelOrderOption({ isShown: canEditChannelOrder }, () => openEditChannelOrder(currentServer.serverId))
        .addSeparator()
        .addKickChannelMembersFromServerOption({ isShown: canKickChannelMembersFromServer }, () => kickMembersFromServer(movableChannelMemberIds, currentServer.serverId))
        .addKickAllMembersFromServerOption({ isShown: canKickAllMembersFromServer }, () => kickMembersFromServer(movableServerMemberIds, currentServer.serverId))
        .addSeparator()
        .addSetReceptionLobbyOption({ isShown: canSetReceptionLobby, isDisabled: isPrivateChannel || isReadonlyChannel }, () =>
          editServer(currentServer.serverId, { receptionLobbyId: channel.channelId }),
        )
        // Kept for the navigation of a server, which the App does not have yet.
        .addSetNavigationChannelOption({ isShown: false })
        .build(),
    [
      user,
      currentServer,
      currentChannel,
      channel,
      movableChannelMemberIds,
      movableServerMemberIds,
      canJoin,
      isPasswordNeeded,
      isInChannel,
      isPrivateChannel,
      isReadonlyChannel,
      canCreateChannel,
      canCreateSubChannel,
      canDeleteChannel,
      canBroadcast,
      canMoveAllMembersToChannel,
      canEditChannelOrder,
      canKickChannelMembersFromServer,
      canKickAllMembersFromServer,
      canSetReceptionLobby,
    ],
  );

  return { buildContextMenu };
};

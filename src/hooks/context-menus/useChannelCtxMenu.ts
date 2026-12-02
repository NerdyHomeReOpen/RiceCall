import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { connectChannel, openChannelSetting, openCreateChannel, openEditChannelOrder, deleteChannel, openServerBroadcast, moveAllUsersToChannel, kickUsersFromServer, editServer } from '@/services';

import ContextMenu from '@/utils/context-menu';

interface UseChannelCtxMenuProps {
  user: Pick<Types.User, 'userId' | 'permissionLevel'>;
  currentServer: Pick<Types.Server, 'serverId' | 'permissionLevel' | 'lobbyId' | 'receptionLobbyId'>;
  currentChannel: Pick<Types.Channel, 'channelId' | 'permissionLevel'>;
  channel: Pick<Types.Channel | Types.Category, 'channelId' | 'permissionLevel' | 'categoryId' | 'visibility' | 'name'>;
  category?: Pick<Types.Category, 'channelId' | 'permissionLevel'>;
  movableChannelUserIds: string[];
  movableServerUserIds: string[];
  canJoin: boolean;
  isPasswordNeeded: boolean;
}

export const useChannelCtxMenu = ({
  channel,
  user,
  currentServer,
  currentChannel,
  movableChannelUserIds,
  movableServerUserIds,
  canJoin,
  isPasswordNeeded,
}: UseChannelCtxMenuProps): Types.ContextMenuBuilder => {
  const permissionLevel = Math.max(user.permissionLevel, currentServer.permissionLevel, channel.permissionLevel);
  const currentPermissionLevel = Math.max(user.permissionLevel, currentServer.permissionLevel, currentChannel.permissionLevel);
  const isInChannel = currentChannel.channelId === channel.channelId;
  const isLobby = currentServer.lobbyId === channel.channelId;
  const isReceptionLobby = currentServer.receptionLobbyId === channel.channelId;
  const isPrivateChannel = channel.visibility === 'private';
  const isReadonlyChannel = channel.visibility === 'readonly';
  const isSubChannel = !!channel.categoryId;
  const canCreateChannel = !isSubChannel && permissionLevel >= Permission.ServerAdmin;
  const canCreateSubChannel = !isLobby && permissionLevel >= Permission.ChannelAdmin;
  const canDeleteChannel = !isLobby && (isSubChannel ? permissionLevel >= Permission.ChannelAdmin : permissionLevel >= Permission.ServerAdmin);
  const canBroadcast = permissionLevel >= Permission.ChannelAdmin;
  const canMoveAllUsersToChannel = !isInChannel && currentPermissionLevel >= Permission.ChannelMod && permissionLevel >= Permission.ChannelMod && movableChannelUserIds.length > 0;
  const canEditChannelOrder = permissionLevel >= Permission.ServerAdmin;
  const canKickChannelUsersFromServer = movableChannelUserIds.length > 0 && permissionLevel >= Permission.Staff;
  const canKickAllUsersFromServer = movableServerUserIds.length > 0 && permissionLevel >= Permission.Staff;
  const canSetReceptionLobby = !isReceptionLobby && permissionLevel >= Permission.ServerAdmin;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addJoinChannelOption({ show: !isInChannel, disabled: !canJoin }, () => connectChannel(currentServer.serverId, channel.channelId, canJoin, isPasswordNeeded))
        .addViewOrEditOption(() => openChannelSetting(user.userId, currentServer.serverId, channel.channelId))
        .addSeparator()
        .addCreateChannelOption({ show: canCreateChannel }, () => openCreateChannel(user.userId, currentServer.serverId))
        .addCreateSubChannelOption({ show: canCreateSubChannel }, () => openCreateChannel(user.userId, currentServer.serverId, channel.categoryId ?? channel.channelId))
        .addDeleteChannelOption({ show: canDeleteChannel }, () => deleteChannel(currentServer.serverId, channel.channelId, channel.name))
        .addSeparator()
        .addBroadcastOption({ show: canBroadcast }, () => openServerBroadcast(currentServer.serverId, channel.channelId))
        .addSeparator()
        .addMoveAllUserToChannelOption({ show: canMoveAllUsersToChannel }, () => moveAllUsersToChannel(movableChannelUserIds, currentServer.serverId, currentChannel.channelId))
        .addEditChannelOrderOption({ show: canEditChannelOrder }, () => openEditChannelOrder(user.userId, currentServer.serverId))
        .addSeparator()
        .addKickChannelUsersFromServerOption({ show: canKickChannelUsersFromServer }, () => kickUsersFromServer(movableChannelUserIds, currentServer.serverId))
        .addKickAllUsersFromServerOption({ show: canKickAllUsersFromServer }, () => kickUsersFromServer(movableServerUserIds, currentServer.serverId))
        .addSeparator()
        .addSetReceptionLobbyOption({ show: canSetReceptionLobby, disabled: isPrivateChannel || isReadonlyChannel }, () => editServer(currentServer.serverId, { receptionLobbyId: channel.channelId }))
        .build(),
    [
      user,
      currentServer,
      currentChannel,
      channel,
      movableChannelUserIds,
      movableServerUserIds,
      canJoin,
      isPasswordNeeded,
      isInChannel,
      isPrivateChannel,
      isReadonlyChannel,
      canCreateChannel,
      canCreateSubChannel,
      canDeleteChannel,
      canBroadcast,
      canMoveAllUsersToChannel,
      canEditChannelOrder,
      canKickChannelUsersFromServer,
      canKickAllUsersFromServer,
      canSetReceptionLobby,
    ],
  );

  return { buildContextMenu };
};

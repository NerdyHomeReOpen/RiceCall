import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openCreateChannel, kickUsersFromServer, openServerBroadcast, openEditChannelOrder } from '@/services';

import { ContextMenu } from '@/utils/context-menu';

interface UseChannelListCtxMenuProps {
  user: Pick<Types.User, 'userId' | 'permissionLevel'>;
  currentServer: Pick<Types.Server, 'serverId' | 'permissionLevel'>;
  currentChannel: Pick<Types.Channel, 'channelId' | 'permissionLevel'>;
  movableServerUserIds: string[];
}

export const useChannelListCtxMenu = ({ user, currentServer, currentChannel, movableServerUserIds }: UseChannelListCtxMenuProps): Types.ContextMenuBuilder => {
  const permissionLevel = Math.max(user.permissionLevel, currentServer.permissionLevel);
  const canCreateChannel = permissionLevel >= Permission.ServerAdmin;
  const canKickAllUsersFromServer = movableServerUserIds.length > 0 && permissionLevel >= Permission.Staff;
  const canBroadcast = permissionLevel >= Permission.ServerAdmin;
  const canEditChannelOrder = permissionLevel >= Permission.ServerAdmin;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addCreateChannelOption({ show: canCreateChannel }, () => openCreateChannel(user.userId, currentServer.serverId))
        .addSeparator()
        .addKickAllUsersFromServerOption({ show: canKickAllUsersFromServer }, () => kickUsersFromServer(movableServerUserIds, currentServer.serverId))
        .addSeparator()
        .addBroadcastOption({ show: canBroadcast }, () => openServerBroadcast(currentServer.serverId, currentChannel.channelId))
        .addSeparator()
        .addEditChannelOrderOption({ show: canEditChannelOrder }, () => openEditChannelOrder(user.userId, currentServer.serverId))
        .build(),
    [user, currentServer, currentChannel, movableServerUserIds, canCreateChannel, canKickAllUsersFromServer, canBroadcast, canEditChannelOrder],
  );

  return { buildContextMenu };
};

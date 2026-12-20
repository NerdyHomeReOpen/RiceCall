import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openCreateChannel, kickMembersFromServer, openServerBroadcast, openEditChannelOrder } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseChannelListContextMenuProps {
  user: Pick<Types.MyUser, 'userId' | 'globalPermissionLevel'>;
  currentServer: Pick<Types.MyServer, 'serverId' | 'properties'>;
  currentChannel: Pick<Types.MyChannel, 'channelId' | 'properties'>;
  movableServerMemberIds: string[];
}

export const useChannelListContextMenu = ({ user, currentServer, currentChannel, movableServerMemberIds }: UseChannelListContextMenuProps): Types.ContextMenuBuilder => {
  const permissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel);
  const canCreateChannel = permissionLevel >= Permission.ServerAdmin;
  const canKickAllMembersFromServer = movableServerMemberIds.length > 0 && permissionLevel >= Permission.Staff;
  const canBroadcast = permissionLevel >= Permission.ServerAdmin;
  const canEditChannelOrder = permissionLevel >= Permission.ServerAdmin;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addCreateChannelOption({ isShown: canCreateChannel }, () => openCreateChannel(user.userId, currentServer.serverId))
        .addSeparator()
        .addKickAllMembersFromServerOption({ isShown: canKickAllMembersFromServer }, () => kickMembersFromServer(movableServerMemberIds, currentServer.serverId))
        .addSeparator()
        .addBroadcastOption({ isShown: canBroadcast }, () => openServerBroadcast(currentServer.serverId, currentChannel.channelId))
        .addSeparator()
        .addEditChannelOrderOption({ isShown: canEditChannelOrder }, () => openEditChannelOrder(user.userId, currentServer.serverId))
        .build(),
    [user, currentServer, currentChannel, movableServerMemberIds, canCreateChannel, canKickAllMembersFromServer, canBroadcast, canEditChannelOrder],
  );

  return { buildContextMenu };
};

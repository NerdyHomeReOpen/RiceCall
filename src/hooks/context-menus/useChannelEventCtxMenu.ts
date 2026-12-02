import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openUserInfo, openKickMemberFromServer, openBlockMember } from '@/services';

import ContextMenu from '@/utils/context-menu';

interface UseChannelEventCtxMenuProps {
  user: Pick<Types.User, 'userId'>;
  currentServer: Pick<Types.Server, 'serverId'>;
  event: Pick<Types.ChannelEvent, 'userId' | 'permissionLevel'>;
  section: 'current' | 'all';
  permissionLevel: Types.Permission;
}

export const useChannelEventCtxMenu = ({ user, currentServer, event, section, permissionLevel }: UseChannelEventCtxMenuProps): Types.ContextMenuBuilder => {
  const isSelf = event.userId === user.userId;
  const isLowerLevel = event.permissionLevel < permissionLevel;
  const isCurrentChannelSection = section === 'current';
  const canKickFromServer = isCurrentChannelSection && !isSelf && isLowerLevel && permissionLevel >= Permission.ServerAdmin;
  const canBlockFromServer = !isSelf && isLowerLevel && permissionLevel >= Permission.ServerAdmin;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addViewProfileOption({ show: true }, () => openUserInfo(event.userId))
        .addKickUserFromServerOption({ show: canKickFromServer }, () => openKickMemberFromServer(event.userId, currentServer.serverId))
        .addBlockUserFromServerOption({ show: canBlockFromServer }, () => openBlockMember(event.userId, currentServer.serverId))
        .build(),
    [currentServer.serverId, event, canKickFromServer, canBlockFromServer],
  );

  return { buildContextMenu };
};

import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openUserInfo, openKickMemberFromServer, openBlockMember } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseChannelEventContextMenuProps {
  user: Pick<Types.User, 'userId'>;
  currentServer: Pick<Types.Server, 'serverId'>;
  event: Pick<Types.ChannelEvent, 'userId' | 'properties'>;
  // The person as they are now, undefined once they left the server: an event has the role of its moment.
  onlineMember: Pick<Types.OnlineMember, 'properties'> | undefined;
  effectivePermissionLevel: Types.Permission;
}

export const useChannelEventContextMenu = ({ user, currentServer, event, onlineMember, effectivePermissionLevel }: UseChannelEventContextMenuProps): Types.ContextMenuBuilder => {
  const isSelf = event.userId === user.userId;
  const isLowerLevel = (onlineMember ?? event).properties.effectivePermissionLevel < effectivePermissionLevel;
  const canKickFromServer = !isSelf && isLowerLevel && onlineMember !== undefined && effectivePermissionLevel >= Permission.ServerAdmin;
  const canBlockFromServer = !isSelf && isLowerLevel && effectivePermissionLevel >= Permission.ServerAdmin;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addViewProfileOption({ isShown: true }, () => openUserInfo(event.userId))
        .addKickMemberFromServerOption({ isShown: canKickFromServer }, () => openKickMemberFromServer(event.userId, currentServer.serverId))
        .addBlockMemberFromServerOption({ isShown: canBlockFromServer }, () => openBlockMember(event.userId, currentServer.serverId))
        .build(),
    [currentServer.serverId, event, canKickFromServer, canBlockFromServer],
  );

  return { buildContextMenu };
};

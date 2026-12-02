import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openUserInfo, unblockUserFromServer } from '@/services';

import ContextMenu from '@/utils/context-menu';

interface UseServerSettingBlockedMemberCtxMenuProps {
  user: Pick<Types.User, 'userId'>;
  server: Pick<Types.Server, 'serverId'>;
  member: Pick<Types.Member, 'userId' | 'name'>;
  permissionLevel: Types.Permission;
}

export const useServerSettingBlockedMemberCtxMenu = ({ user, server, member, permissionLevel }: UseServerSettingBlockedMemberCtxMenuProps): Types.ContextMenuBuilder => {
  const isSelf = member.userId === user.userId;
  const canUnblockFromServer = !isSelf && permissionLevel >= Permission.ServerAdmin;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addViewProfileOption({ show: true }, () => openUserInfo(member.userId))
        .addUnblockUserFromServerOption({ show: canUnblockFromServer }, () => unblockUserFromServer(member.userId, server.serverId, member.name))
        .build(),
    [server.serverId, member, canUnblockFromServer],
  );

  return { buildContextMenu };
};

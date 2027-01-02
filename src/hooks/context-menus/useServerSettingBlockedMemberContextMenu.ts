import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openUserInfo, unblockMemberFromServer } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseServerSettingBlockedMemberContextMenuProps {
  server: Pick<Types.Server, 'serverId'>;
  member: Pick<Types.Member, 'userId' | 'name' | 'properties'>;
  effectivePermissionLevel: Types.Permission;
}

export const useServerSettingBlockedMemberContextMenu = ({ server, member, effectivePermissionLevel }: UseServerSettingBlockedMemberContextMenuProps): Types.ContextMenuBuilder => {
  const canUnblock = effectivePermissionLevel >= Permission.ServerAdmin && effectivePermissionLevel > member.properties.serverPermissionLevel;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addViewProfileOption({ isShown: true }, () => openUserInfo(member.userId))
        .addUnblockMemberFromServerOption({ isShown: canUnblock }, () => unblockMemberFromServer(member.userId, server.serverId, member.name))
        .build(),
    [server.serverId, member, canUnblock],
  );

  return { buildContextMenu };
};

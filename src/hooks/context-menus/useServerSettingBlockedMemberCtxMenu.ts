import { useCallback } from 'react';

import type * as Types from '@/types';

import { openUserInfo, unblockUserFromServer } from '@/services';

import ContextMenu from '@/utils/context-menu';

interface UseServerSettingBlockedMemberCtxMenuProps {
  user: Pick<Types.User, 'userId'>;
  server: Pick<Types.Server, 'serverId'>;
  member: Pick<Types.Member, 'userId' | 'name'>;
}

export const useServerSettingBlockedMemberCtxMenu = ({ user, server, member }: UseServerSettingBlockedMemberCtxMenuProps): Types.ContextMenuBuilder => {
  const isSelf = member.userId === user.userId;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addViewProfileOption({ show: !isSelf }, () => openUserInfo(member.userId))
        .addUnblockUserFromServerOption({ show: true }, () => unblockUserFromServer(member.userId, server.serverId, member.name))
        .build(),
    [server.serverId, member, isSelf],
  );

  return { buildContextMenu };
};

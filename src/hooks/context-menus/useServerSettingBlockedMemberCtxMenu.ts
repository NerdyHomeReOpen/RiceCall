import { useCallback } from 'react';

import type * as Types from '@/types';

import { openUserInfo, unblockUserFromServer } from '@/services';

import { ContextMenu } from '@/utils/context-menu';

interface UseServerSettingBlockedMemberCtxMenuProps {
  server: Pick<Types.Server, 'serverId'>;
  member: Pick<Types.Member, 'userId' | 'name'>;
}

export const useServerSettingBlockedMemberCtxMenu = ({ server, member }: UseServerSettingBlockedMemberCtxMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addViewProfileOption({ show: true }, () => openUserInfo(member.userId))
        .addUnblockUserFromServerOption({ show: true }, () => unblockUserFromServer(member.userId, server.serverId, member.name))
        .build(),
    [server.serverId, member],
  );

  return { buildContextMenu };
};

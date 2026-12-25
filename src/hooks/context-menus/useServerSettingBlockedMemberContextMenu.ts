import { useCallback } from 'react';

import type * as Types from '@/types';

import { openUserInfo, unblockMemberFromServer } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseServerSettingBlockedMemberContextMenuProps {
  server: Pick<Types.Server, 'serverId'>;
  member: Pick<Types.Member, 'userId' | 'name'>;
}

export const useServerSettingBlockedMemberContextMenu = ({ server, member }: UseServerSettingBlockedMemberContextMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addViewProfileOption({ isShown: true }, () => openUserInfo(member.userId))
        .addUnblockMemberFromServerOption({ isShown: true }, () => unblockMemberFromServer(member.userId, server.serverId, member.name))
        .build(),
    [server.serverId, member],
  );

  return { buildContextMenu };
};

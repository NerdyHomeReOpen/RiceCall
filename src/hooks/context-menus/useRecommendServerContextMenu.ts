import { useCallback } from 'react';

import type * as Types from '@/types';

import { openServerSetting } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseRecommendServerContextMenuProps {
  user: Pick<Types.User, 'userId'>;
  recommendServer: Pick<Types.RecommendServer, 'serverId'>;
  onJoinServer: () => void;
}

export const useRecommendServerContextMenu = ({ user, recommendServer, onJoinServer }: UseRecommendServerContextMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addJoinServerOption(onJoinServer)
        .addViewServerInfoOption(() => openServerSetting(user.userId, recommendServer.serverId))
        .build(),
    [user, recommendServer, onJoinServer],
  );

  return { buildContextMenu };
};

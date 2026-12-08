import { useCallback } from 'react';

import type * as Types from '@/types';

import { openEditFriendGroupName, deleteFriendGroup } from '@/services';

import { ContextMenu } from '@/utils/context-menu';

interface UseFriendGroupCtxMenuProps {
  user: Pick<Types.User, 'userId'>;
  friendGroup: Pick<Types.FriendGroup, 'friendGroupId' | 'name'>;
}

export const useFriendGroupCtxMenu = ({ user, friendGroup }: UseFriendGroupCtxMenuProps): Types.ContextMenuBuilder => {
  const isCustomFriendGroup = !['', 'default', 'blacklist', 'stranger'].includes(friendGroup.friendGroupId);

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addEditFriendGroupNameOption({ show: isCustomFriendGroup }, () => openEditFriendGroupName(user.userId, friendGroup.friendGroupId))
        .addDeleteFriendGroupOption({ show: isCustomFriendGroup }, () => deleteFriendGroup(friendGroup.friendGroupId, friendGroup.name))
        .build(),
    [user, friendGroup, isCustomFriendGroup],
  );

  return { buildContextMenu };
};

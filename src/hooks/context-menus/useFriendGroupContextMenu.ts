import { useCallback } from 'react';

import type * as Types from '@/types';

import { openEditFriendGroupName, deleteFriendGroup } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseFriendGroupContextMenuProps {
  user: Pick<Types.User, 'userId'>;
  friendGroup: Pick<Types.MyFriendGroup, 'friendGroupId' | 'name'>;
}

export const useFriendGroupContextMenu = ({ user, friendGroup }: UseFriendGroupContextMenuProps): Types.ContextMenuBuilder => {
  const isCustomFriendGroup = !['', 'default', 'blacklist', 'stranger'].includes(friendGroup.friendGroupId);

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addEditFriendGroupNameOption({ isShown: isCustomFriendGroup }, () => openEditFriendGroupName(user.userId, friendGroup.friendGroupId))
        .addDeleteFriendGroupOption({ isShown: isCustomFriendGroup }, () => deleteFriendGroup(friendGroup.friendGroupId, friendGroup.name))
        .build(),
    [user, friendGroup, isCustomFriendGroup],
  );

  return { buildContextMenu };
};

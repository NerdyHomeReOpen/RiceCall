import { useCallback } from 'react';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import { openDirectMessage, openUserInfo, openApplyFriend, openEditFriendNote, editFriend, unblockUser, blockUser, deleteFriend, deleteFriendApplication } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseFriendTabContextMenuProps {
  user: Pick<Types.User, 'userId'>;
  friend: Pick<Types.MyFriend, 'userId' | 'name' | 'properties'>;
  friendGroups: Types.MyFriendGroup[];
  defaultFriendGroup: Types.MyFriendGroup;
}

export const useFriendTabContextMenu = ({ user, friend, friendGroups, defaultFriendGroup }: UseFriendTabContextMenuProps): Types.ContextMenuBuilder => {
  const isSelf = friend.userId === user.userId;
  const isFriend = friend.properties.relationStatus === RelationStatus.Friend;
  const isStranger = friend.properties.relationStatus === RelationStatus.Stranger;
  const isPending = friend.properties.relationStatus === RelationStatus.Pending;
  const canAddFriend = !isSelf && !isFriend;
  const canEditNote = !isSelf && isFriend;
  const canSetPermission = !isSelf && isFriend;
  const canEditFriendGroup = !isSelf && !isStranger && !friend.properties.isBlocked;
  const canDeleteFriend = !isSelf && isFriend;
  const canDeleteFriendApplication = !isSelf && isPending;

  const buildContextMenu = useCallback(() => {
    const friendGroupMenu = new ContextMenu();

    for (const friendGroup of [defaultFriendGroup, ...friendGroups]) {
      const friendGroupId = friendGroup.friendGroupId || null;
      friendGroupMenu.addFriendGroupOption({ friendGroup, isShown: friendGroupId !== friend.properties.friendGroupId }, () => editFriend(friend.userId, { friendGroupId }));
    }

    const friendGroupItems = friendGroupMenu.build();
    const canOpenFriendGroups = canEditFriendGroup && friendGroupItems.some((item) => item.isShown);

    return new ContextMenu()
      .addDirectMessageOption({ isShown: !isSelf }, () => openDirectMessage(friend.userId))
      .addViewProfileOption({ isShown: true }, () => openUserInfo(friend.userId))
      .addAddFriendOption({ isShown: canAddFriend }, () => openApplyFriend(user.userId, friend.userId))
      .addEditNoteOption({ isShown: canEditNote }, () => openEditFriendNote(user.userId, friend.userId))
      .addSeparator()
      .addPermissionSettingOption({ isShown: canSetPermission, isDisabled: true, onHideOrShowOnlineClick: () => {}, onNotifyFriendOnlineClick: () => {} })
      .addEditFriendFriendGroupOption({ isShown: canOpenFriendGroups }, friendGroupItems)
      .addBlockUserOption({ isShown: !isSelf, isBlocked: friend.properties.isBlocked }, () =>
        friend.properties.isBlocked ? unblockUser(friend.userId, friend.name) : blockUser(friend.userId, friend.name),
      )
      .addDeleteFriendOption({ isShown: canDeleteFriend }, () => deleteFriend(friend.userId, friend.name))
      .addDeleteFriendApplicationOption({ isShown: canDeleteFriendApplication }, () => deleteFriendApplication(friend.userId))
      .build();
  }, [user, friend, friendGroups, defaultFriendGroup, isSelf, canAddFriend, canEditNote, canSetPermission, canEditFriendGroup, canDeleteFriend, canDeleteFriendApplication]);

  return { buildContextMenu };
};

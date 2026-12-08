import { useCallback } from 'react';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import { openDirectMessage, openUserInfo, openApplyFriend, openEditFriendNote, editFriend, unblockUser, blockUser, deleteFriend, deleteFriendApplication } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseFriendTabContextMenuProps {
  user: Pick<Types.User, 'userId'>;
  friend: Pick<Types.Friend, 'targetId' | 'name' | 'relationStatus' | 'isBlocked' | 'friendGroupId'>;
  friendGroups: Types.FriendGroup[];
  defaultFriendGroup: Types.FriendGroup;
}

export const useFriendTabContextMenu = ({ user, friend, friendGroups, defaultFriendGroup }: UseFriendTabContextMenuProps): Types.ContextMenuBuilder => {
  const isSelf = friend.targetId === user.userId;
  const isFriend = friend.relationStatus === RelationStatus.Friend;
  const isStranger = friend.relationStatus === RelationStatus.Stranger;
  const isPending = friend.relationStatus === RelationStatus.Pending;
  const canAddFriend = !isSelf && !isFriend;
  const canEditNote = !isSelf && isFriend;
  const canSetPermission = !isSelf && isFriend;
  const canEditFriendGroup = !isSelf && !isStranger && !friend.isBlocked;
  const canDeleteFriend = !isSelf && isFriend;
  const canDeleteFriendApplication = !isSelf && isPending;

  const buildContextMenu = useCallback(() => {
    const friendGroupMenu = new ContextMenu();

    for (const friendGroup of [defaultFriendGroup, ...friendGroups]) {
      const friendGroupId = friendGroup.friendGroupId || null;
      friendGroupMenu.addFriendGroupOption({ friendGroup, isShown: friendGroupId !== friend.friendGroupId }, () => editFriend(friend.targetId, { friendGroupId }));
    }

    const friendGroupItems = friendGroupMenu.build();
    const canOpenFriendGroups = canEditFriendGroup && friendGroupItems.some((item) => item.isShown);

    return new ContextMenu()
      .addDirectMessageOption({ isShown: !isSelf }, () => openDirectMessage(friend.targetId))
      .addViewProfileOption({ isShown: true }, () => openUserInfo(friend.targetId))
      .addAddFriendOption({ isShown: canAddFriend }, () => openApplyFriend(user.userId, friend.targetId))
      .addEditNoteOption({ isShown: canEditNote }, () => openEditFriendNote(user.userId, friend.targetId))
      .addSeparator()
      .addPermissionSettingOption({ isShown: canSetPermission, isDisabled: true, onHideOrShowOnlineClick: () => {}, onNotifyFriendOnlineClick: () => {} })
      .addEditFriendFriendGroupOption({ isShown: canOpenFriendGroups }, friendGroupItems)
      .addBlockUserOption({ isShown: !isSelf, isBlocked: friend.isBlocked }, () => (friend.isBlocked ? unblockUser(friend.targetId, friend.name) : blockUser(friend.targetId, friend.name)))
      .addDeleteFriendOption({ isShown: canDeleteFriend }, () => deleteFriend(friend.targetId, friend.name))
      .addDeleteFriendApplicationOption({ isShown: canDeleteFriendApplication }, () => deleteFriendApplication(friend.targetId))
      .build();
  }, [user, friend, friendGroups, defaultFriendGroup, isSelf, canAddFriend, canEditNote, canSetPermission, canEditFriendGroup, canDeleteFriend, canDeleteFriendApplication]);

  return { buildContextMenu };
};

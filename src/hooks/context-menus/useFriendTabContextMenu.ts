import { useCallback } from 'react';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import { openDirectMessage, openUserInfo, openApplyFriend, openEditFriendNote, editFriend, inviteFriendsToServer, unblockUser, blockUser, deleteFriend, deleteFriendApplication } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseFriendTabContextMenuProps {
  user: Pick<Types.User, 'userId'>;
  friend: Pick<Types.MyFriend, 'userId' | 'name' | 'properties'>;
  friendGroups: Types.MyFriendGroup[];
  defaultFriendGroup: Types.MyFriendGroup;
  currentServer: Pick<Types.MyServer, 'serverId' | 'name' | 'specialId' | 'displayId'>;
  canJoinFriendServer: boolean;
  onJoinFriendServer: () => void;
}

export const useFriendTabContextMenu = ({
  user,
  friend,
  friendGroups,
  defaultFriendGroup,
  currentServer,
  canJoinFriendServer,
  onJoinFriendServer,
}: UseFriendTabContextMenuProps): Types.ContextMenuBuilder => {
  const { hideOnline, notifyOnline } = friend.properties;
  const isSelf = friend.userId === user.userId;
  const isFriend = friend.properties.relationStatus === RelationStatus.Friend;
  const isStranger = friend.properties.relationStatus === RelationStatus.Stranger;
  const isPending = friend.properties.relationStatus === RelationStatus.Pending;
  const canAddFriend = !isSelf && !isFriend && !friend.properties.isBlocked;
  const canEditNote = !isSelf && isFriend;
  const canSetPermission = !isSelf && isFriend;
  const canInviteToServer = !isSelf && isFriend && !friend.properties.isBlocked;
  const canEditFriendGroup = !isSelf && !isStranger && !friend.properties.isBlocked;
  const canRemoveFromFriendGroup = canEditFriendGroup && !!friend.properties.friendGroupId;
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
      .addStartTemporaryChatOption({ isShown: !isSelf && isFriend })
      .addViewProfileOption({ isShown: true }, () => openUserInfo(friend.userId))
      .addAddFriendOption({ isShown: canAddFriend }, () => openApplyFriend(user.userId, friend.userId))
      .addEditNoteOption({ isShown: canEditNote }, () => openEditFriendNote(user.userId, friend.userId))
      .addSeparator()
      .addJoinFriendServerOption({ isShown: !isSelf && isFriend, isDisabled: !canJoinFriendServer }, onJoinFriendServer)
      .addInviteFriendToCurrentServerOption({ isShown: canInviteToServer, isDisabled: !currentServer.serverId }, () => inviteFriendsToServer([friend.userId], currentServer))
      .addSeparator()
      .addPermissionSettingOption({
        isShown: canSetPermission,
        hideOnline,
        notifyOnline,
        onHideOrShowOnlineClick: () => editFriend(friend.userId, { hideOnline: !hideOnline }),
        onNotifyFriendOnlineClick: () => {
          // A browser asks the user only while they are pressing something, and some have no notices at all.
          if (!notifyOnline) void window.Notification?.requestPermission();

          void editFriend(friend.userId, { notifyOnline: !notifyOnline });
        },
      })
      .addEditFriendFriendGroupOption({ isShown: canOpenFriendGroups }, friendGroupItems)
      .addRemoveFromFriendGroupOption({ isShown: canRemoveFromFriendGroup }, () => editFriend(friend.userId, { friendGroupId: null }))
      .addBlockUserOption({ isShown: !isSelf, isBlocked: friend.properties.isBlocked }, () =>
        friend.properties.isBlocked ? unblockUser(friend.userId, friend.name) : blockUser(friend.userId, friend.name),
      )
      .addDeleteFriendOption({ isShown: canDeleteFriend }, () => deleteFriend(friend.userId, friend.name))
      .addDeleteFriendApplicationOption({ isShown: canDeleteFriendApplication }, () => deleteFriendApplication(friend.userId))
      .build();
  }, [
    user,
    friend,
    friendGroups,
    defaultFriendGroup,
    currentServer,
    canJoinFriendServer,
    onJoinFriendServer,
    hideOnline,
    notifyOnline,
    isSelf,
    isFriend,
    canAddFriend,
    canEditNote,
    canSetPermission,
    canInviteToServer,
    canEditFriendGroup,
    canRemoveFromFriendGroup,
    canDeleteFriend,
    canDeleteFriendApplication,
  ]);

  return { buildContextMenu };
};

import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import {
  increaseUserQueueTime,
  moveUserQueuePositionUp,
  moveUserQueuePositionDown,
  removeUserFromQueue,
  clearQueue,
  openDirectMessage,
  openUserInfo,
  openApplyFriend,
  openEditNickname,
  forbidUserVoiceInChannel,
  forbidUserTextInChannel,
  openKickMemberFromChannel,
  openKickMemberFromServer,
  openBlockMember,
  terminateMember,
  openInviteMember,
} from '@/services';

import { ContextMenu } from '@/utils/context-menu';

import { useMemberManagementCtxMenu } from '@/hooks/context-menus/useMemberManagementCtxMenu';

interface UseQueueUserCtxMenuProps {
  user: Pick<Types.User, 'userId' | 'permissionLevel'>;
  currentServer: Pick<Types.Server, 'serverId' | 'permissionLevel' | 'lobbyId'>;
  currentChannel: Pick<Types.Channel, 'channelId' | 'permissionLevel' | 'categoryId'>;
  queueMember: Pick<Types.QueueMember, 'userId' | 'permissionLevel' | 'name' | 'currentServerId' | 'currentChannelId' | 'isVoiceMuted' | 'isTextMuted' | 'position'>;
  queueLength: number;
  isMuted: boolean;
  isFriend: boolean;
  onMuteUser: (userId: string) => void;
  onUnmuteUser: (userId: string) => void;
}

export const useQueueUserCtxMenu = ({
  user,
  currentServer,
  currentChannel,
  queueMember,
  queueLength,
  isMuted,
  isFriend,
  onMuteUser,
  onUnmuteUser,
}: UseQueueUserCtxMenuProps): Types.ContextMenuBuilder => {
  const { t } = useTranslation();
  const permissionLevel = Math.max(user.permissionLevel, currentServer.permissionLevel, currentChannel.permissionLevel);
  const isSelf = queueMember.userId === user.userId;
  const isLowerLevel = queueMember.permissionLevel < permissionLevel;
  const isInSameServer = queueMember.currentServerId === currentServer.serverId;
  const isInLobby = queueMember.currentChannelId === currentServer.lobbyId;
  const isChannelMod = permissionLevel >= Permission.ChannelMod;
  const canIncreaseQueueTime = queueMember.position === 0 && isChannelMod;
  const canMoveUpQueue = queueMember.position > 1 && isChannelMod;
  const canMoveDownQueue = queueMember.position > 0 && queueMember.position < queueLength - 1 && isChannelMod;
  const canAddFriend = !isSelf && !isFriend;
  const canEditNickname = (isSelf || (permissionLevel >= Permission.ServerAdmin && isLowerLevel)) && queueMember.permissionLevel >= Permission.Member;
  const canMuteInChannel = !isSelf && isLowerLevel && isChannelMod;
  const canKickFromChannel = !isSelf && isLowerLevel && !isInLobby && isChannelMod;
  const canKickFromServer = !isSelf && isLowerLevel && isInSameServer && permissionLevel >= Permission.ServerAdmin;
  const canBlockFromServer = !isSelf && isLowerLevel && permissionLevel >= Permission.ServerAdmin;
  const canTerminateSelfMembership = isSelf && permissionLevel >= Permission.Member && permissionLevel < Permission.ServerOwner;
  const canInviteToBeMember = !isSelf && queueMember.permissionLevel < Permission.Member && permissionLevel >= Permission.ServerAdmin;
  const canManageMember = !isSelf && isLowerLevel && queueMember.permissionLevel >= Permission.Member && isChannelMod;
  const { buildMemberManagementCtxMenu } = useMemberManagementCtxMenu({ user, currentServer, channel: currentChannel, member: queueMember });

  const buildContextMenu = useCallback(() => {
    const memberManagementItems = buildMemberManagementCtxMenu();
    const canOpenMemberManagement = canManageMember && memberManagementItems.some((item) => item.show);

    return new ContextMenu()
      .addIncreaseQueueTimeOption({ show: canIncreaseQueueTime }, () => increaseUserQueueTime(queueMember.userId, currentServer.serverId, currentChannel.channelId))
      .addMoveUpQueueOption({ show: canMoveUpQueue }, () => moveUserQueuePositionUp(queueMember.userId, currentServer.serverId, currentChannel.channelId, queueMember.position - 1))
      .addMoveDownQueueOption({ show: canMoveDownQueue }, () => moveUserQueuePositionDown(queueMember.userId, currentServer.serverId, currentChannel.channelId, queueMember.position + 1))
      .addRemoveFromQueueOption({ show: isChannelMod }, () => removeUserFromQueue(queueMember.userId, currentServer.serverId, currentChannel.channelId, queueMember.name))
      .addClearQueueOption({ show: isChannelMod }, () => clearQueue(currentServer.serverId, currentChannel.channelId))
      .addSeparator()
      .addDirectMessageOption({ show: !isSelf }, () => openDirectMessage(queueMember.userId))
      .addViewProfileOption({ show: true }, () => openUserInfo(queueMember.userId))
      .addAddFriendOption({ show: canAddFriend }, () => openApplyFriend(user.userId, queueMember.userId))
      .addSetMuteOption({ show: !isSelf, isMuted }, () => (isMuted ? onUnmuteUser(queueMember.userId) : onMuteUser(queueMember.userId)))
      .addEditNicknameOptionWithNoIcon({ show: canEditNickname }, () => openEditNickname(queueMember.userId, currentServer.serverId))
      .addSeparator()
      .addForbidVoiceOption({ show: canMuteInChannel, isVoiceMuted: queueMember.isVoiceMuted }, () =>
        forbidUserVoiceInChannel(queueMember.userId, currentServer.serverId, currentChannel.channelId, !queueMember.isVoiceMuted),
      )
      .addForbidTextOption({ show: canMuteInChannel, isTextMuted: queueMember.isTextMuted }, () =>
        forbidUserTextInChannel(queueMember.userId, currentServer.serverId, currentChannel.channelId, !queueMember.isTextMuted),
      )
      .addKickUserFromChannelOption({ show: canKickFromChannel }, () => openKickMemberFromChannel(queueMember.userId, currentServer.serverId, currentChannel.channelId))
      .addKickUserFromServerOption({ show: canKickFromServer }, () => openKickMemberFromServer(queueMember.userId, currentServer.serverId))
      .addBlockUserFromServerOption({ show: canBlockFromServer }, () => openBlockMember(queueMember.userId, currentServer.serverId))
      .addSeparator()
      .addTerminateSelfMembershipOption({ show: canTerminateSelfMembership }, () => terminateMember(user.userId, currentServer.serverId, t('self')))
      .addInviteToBeMemberOption({ show: canInviteToBeMember }, () => openInviteMember(queueMember.userId, currentServer.serverId))
      .addMemberManagementOption({ show: canOpenMemberManagement }, memberManagementItems)
      .build();
  }, [
    user,
    currentServer,
    currentChannel,
    queueMember,
    isMuted,
    isSelf,
    isChannelMod,
    canIncreaseQueueTime,
    canMoveUpQueue,
    canMoveDownQueue,
    canAddFriend,
    canEditNickname,
    canMuteInChannel,
    canKickFromChannel,
    canKickFromServer,
    canBlockFromServer,
    canTerminateSelfMembership,
    canInviteToBeMember,
    canManageMember,
    t,
    onMuteUser,
    onUnmuteUser,
    buildMemberManagementCtxMenu,
  ]);

  return { buildContextMenu };
};

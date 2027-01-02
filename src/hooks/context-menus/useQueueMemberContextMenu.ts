import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission, QueuePosition } from '@/types';

import {
  increaseMemberQueueTime,
  moveMemberQueuePositionUp,
  moveMemberQueuePositionDown,
  removeMemberFromQueue,
  clearQueue,
  openDirectMessage,
  openUserInfo,
  openApplyFriend,
  openEditNickname,
  forbidMemberVoiceInChannel,
  forbidMemberTextInChannel,
  kickMemberFromChannel,
  openKickMemberFromServer,
  openBlockMember,
  terminateMember,
  openInviteMember,
} from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

import { useMemberManagementContextMenu } from './useMemberManagementContextMenu';

// Positions count from the one who is speaking, at 0.
const SECOND_QUEUE_POSITION = 1;

interface UseQueueMemberContextMenuProps {
  user: Pick<Types.MyUser, 'userId' | 'globalPermissionLevel'>;
  currentServer: Pick<Types.MyServer, 'serverId' | 'properties' | 'lobbyId'>;
  currentChannel: Pick<Types.MyChannel, 'channelId' | 'properties' | 'categoryId'>;
  queueMember: Pick<Types.QueueMember, 'userId' | 'name' | 'currentChannelId' | 'properties' | 'position'>;
  queueLength: number;
  isMuted: boolean;
  isFriend: boolean;
  isBlocked: boolean;
  onMuteUser: (userId: string) => void;
  onUnmuteUser: (userId: string) => void;
}

export const useQueueMemberContextMenu = ({
  user,
  currentServer,
  currentChannel,
  queueMember,
  queueLength,
  isMuted,
  isFriend,
  isBlocked,
  onMuteUser,
  onUnmuteUser,
}: UseQueueMemberContextMenuProps): Types.ContextMenuBuilder => {
  const { t } = useTranslation();
  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, currentChannel.properties.channelPermissionLevel);
  const isSelf = queueMember.userId === user.userId;
  const isLowerLevel = queueMember.properties.effectivePermissionLevel < effectivePermissionLevel;
  const isInSameServer = queueMember.properties.serverId === currentServer.serverId;
  const isInLobby = queueMember.currentChannelId === currentServer.lobbyId;
  const isChannelMod = effectivePermissionLevel >= Permission.ChannelMod;
  const canIncreaseQueueTime = queueMember.position === QueuePosition.Default && isChannelMod;
  const canMoveUpQueue = queueMember.position > 1 && isChannelMod;
  const canMoveDownQueue = queueMember.position > 0 && queueMember.position < queueLength - 1 && isChannelMod;
  const canAddFriend = !isSelf && !isFriend && !isBlocked;
  const canEditNickname = (isSelf || (effectivePermissionLevel >= Permission.ServerAdmin && isLowerLevel)) && queueMember.properties.effectivePermissionLevel >= Permission.Member;
  const canMuteInChannel = !isSelf && isLowerLevel && isChannelMod;
  const canKickFromChannel = !isSelf && isLowerLevel && !isInLobby && isChannelMod;
  const canKickFromServer = !isSelf && isLowerLevel && isInSameServer && effectivePermissionLevel >= Permission.ServerAdmin;
  const canBlockFromServer = !isSelf && isLowerLevel && effectivePermissionLevel >= Permission.ServerAdmin;
  const canTerminateSelfMembership = isSelf && effectivePermissionLevel >= Permission.Member && effectivePermissionLevel < Permission.ServerOwner;
  const canInviteToBeMember = !isSelf && queueMember.properties.effectivePermissionLevel < Permission.Member && effectivePermissionLevel >= Permission.ServerAdmin;
  const canManageMember = !isSelf && isLowerLevel && queueMember.properties.effectivePermissionLevel >= Permission.Member && isChannelMod;
  const { buildMemberManagementContextMenu } = useMemberManagementContextMenu({ user, currentServer, channel: currentChannel, member: queueMember });

  const buildContextMenu = useCallback(() => {
    const memberManagementItems = buildMemberManagementContextMenu();
    const canOpenMemberManagement = canManageMember && memberManagementItems.some((item) => item.isShown);

    return new ContextMenu()
      .addIncreaseQueueTimeOption({ isShown: canIncreaseQueueTime }, () => increaseMemberQueueTime(queueMember.userId, currentServer.serverId, currentChannel.channelId))
      .addMoveUpQueueOption({ isShown: canMoveUpQueue }, () => moveMemberQueuePositionUp(queueMember.userId, currentServer.serverId, currentChannel.channelId, queueMember.position - 1))
      .addMoveDownQueueOption({ isShown: canMoveDownQueue }, () => moveMemberQueuePositionDown(queueMember.userId, currentServer.serverId, currentChannel.channelId, queueMember.position + 1))
      .addMoveToSecondQueuePositionOption({ isShown: canMoveUpQueue }, () => moveMemberQueuePositionUp(queueMember.userId, currentServer.serverId, currentChannel.channelId, SECOND_QUEUE_POSITION))
      .addRemoveFromQueueOption({ isShown: isChannelMod }, () => removeMemberFromQueue(queueMember.userId, currentServer.serverId, currentChannel.channelId, queueMember.name))
      .addClearQueueOption({ isShown: isChannelMod }, () => clearQueue(currentServer.serverId, currentChannel.channelId))
      .addSeparator()
      .addShareMicWithUserOption({ isShown: isChannelMod })
      .addSeparator()
      .addDirectMessageOption({ isShown: !isSelf }, () => openDirectMessage(queueMember.userId))
      .addViewProfileOption({ isShown: true }, () => openUserInfo(queueMember.userId))
      .addAddFriendOption({ isShown: canAddFriend }, () => openApplyFriend(user.userId, queueMember.userId))
      .addSetMuteOption({ isShown: !isSelf, isMuted }, () => (isMuted ? onUnmuteUser(queueMember.userId) : onMuteUser(queueMember.userId)))
      .addEditNicknameOptionWithNoIcon({ isShown: canEditNickname }, () => openEditNickname(queueMember.userId, currentServer.serverId))
      .addSeparator()
      .addForbidVoiceOption({ isShown: canMuteInChannel, isVoiceMuted: queueMember.properties.isVoiceMuted }, () =>
        forbidMemberVoiceInChannel(queueMember.userId, currentServer.serverId, currentChannel.channelId, !queueMember.properties.isVoiceMuted),
      )
      .addForbidTextOption({ isShown: canMuteInChannel, isTextMuted: queueMember.properties.isTextMuted }, () =>
        forbidMemberTextInChannel(queueMember.userId, currentServer.serverId, currentChannel.channelId, !queueMember.properties.isTextMuted),
      )
      .addKickMemberFromChannelOption({ isShown: canKickFromChannel }, () =>
        kickMemberFromChannel(queueMember.userId, currentServer.serverId, currentChannel.channelId, queueMember.properties.nickname || queueMember.name),
      )
      .addKickMemberFromServerOption({ isShown: canKickFromServer }, () => openKickMemberFromServer(queueMember.userId, currentServer.serverId))
      .addBlockMemberFromServerOption({ isShown: canBlockFromServer }, () => openBlockMember(queueMember.userId, currentServer.serverId))
      .addSeparator()
      .addTerminateSelfMembershipOption({ isShown: canTerminateSelfMembership }, () => terminateMember(user.userId, currentServer.serverId, t('self')))
      .addInviteToBeMemberOption({ isShown: canInviteToBeMember }, () => openInviteMember(queueMember.userId, currentServer.serverId))
      .addMemberManagementOption({ isShown: canOpenMemberManagement }, memberManagementItems)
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
    buildMemberManagementContextMenu,
  ]);

  return { buildContextMenu };
};

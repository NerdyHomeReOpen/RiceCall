import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import {
  connectChannel,
  addMemberToQueue,
  openDirectMessage,
  openUserInfo,
  openApplyFriend,
  openEditNickname,
  moveMemberToChannel,
  forbidMemberVoiceInChannel,
  forbidMemberTextInChannel,
  openKickMemberFromChannel,
  openKickMemberFromServer,
  openBlockMember,
  terminateMember,
  openInviteMember,
} from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

import { useMemberManagementContextMenu } from './useMemberManagementContextMenu';

interface UseMemberContextMenuProps {
  user: Pick<Types.User, 'userId' | 'permissionLevel'>;
  currentServer: Pick<Types.Server, 'serverId' | 'permissionLevel' | 'lobbyId'>;
  currentChannel: Pick<Types.Channel, 'channelId' | 'permissionLevel'>;
  channel: Pick<Types.Channel | Types.Category, 'channelId' | 'permissionLevel' | 'categoryId'>;
  member: Pick<Types.OnlineMember, 'userId' | 'permissionLevel' | 'name' | 'currentServerId' | 'currentChannelId' | 'isVoiceMuted' | 'isTextMuted'>;
  isMuted: boolean;
  isFriend: boolean;
  isInQueue: boolean;
  isChannelQueueMode: boolean;
  canJoin: boolean;
  isPasswordNeeded: boolean;
  onMuteUser: (userId: string) => void;
  onUnmuteUser: (userId: string) => void;
}

export const useMemberContextMenu = ({
  member,
  channel,
  user,
  currentServer,
  currentChannel,
  isMuted,
  isFriend,
  isInQueue,
  isChannelQueueMode,
  canJoin,
  isPasswordNeeded,
  onMuteUser,
  onUnmuteUser,
}: UseMemberContextMenuProps): Types.ContextMenuBuilder => {
  const { t } = useTranslation();
  const permissionLevel = Math.max(user.permissionLevel, currentServer.permissionLevel, channel.permissionLevel);
  const currentPermissionLevel = Math.max(user.permissionLevel, currentServer.permissionLevel, currentChannel.permissionLevel);
  const isSelf = member.userId === user.userId;
  const isLowerLevel = member.permissionLevel < permissionLevel;
  const isEqualOrLowerLevel = member.permissionLevel <= permissionLevel;
  const isInSameChannel = member.currentChannelId === currentChannel.channelId;
  const isInSameServer = member.currentServerId === currentServer.serverId;
  const isInLobby = member.currentChannelId === currentServer.lobbyId;
  const canJoinMemberChannel = !isSelf && !isInSameChannel;
  const canAddToQueue = !isSelf && isChannelQueueMode && permissionLevel >= Permission.ChannelMod;
  const canAddFriend = !isSelf && !isFriend;
  const canEditNickname = (isSelf || (permissionLevel >= Permission.ServerAdmin && isLowerLevel)) && member.permissionLevel >= Permission.Member;
  const canMoveToChannel = !isSelf && !isInSameChannel && isEqualOrLowerLevel && currentPermissionLevel >= Permission.ChannelMod && permissionLevel >= Permission.ChannelMod;
  const canMuteInChannel = !isSelf && isLowerLevel && permissionLevel >= Permission.ChannelMod;
  const canKickFromChannel = !isSelf && isLowerLevel && !isInLobby && permissionLevel >= Permission.ChannelMod;
  const canKickFromServer = !isSelf && isLowerLevel && isInSameServer && permissionLevel >= Permission.ServerAdmin;
  const canBlockFromServer = !isSelf && isLowerLevel && permissionLevel >= Permission.ServerAdmin;
  const canTerminateSelfMembership = isSelf && permissionLevel >= Permission.Member && permissionLevel < Permission.ServerOwner;
  const canInviteToBeMember = !isSelf && member.permissionLevel < Permission.Member && permissionLevel >= Permission.ServerAdmin;
  const canManageMember = !isSelf && isLowerLevel && member.permissionLevel >= Permission.Member && permissionLevel >= Permission.ChannelMod;
  const { buildMemberManagementContextMenu } = useMemberManagementContextMenu({ user, currentServer, channel, member });

  const buildContextMenu = useCallback(() => {
    const memberManagementItems = buildMemberManagementContextMenu();
    const canOpenMemberManagement = canManageMember && memberManagementItems.some((item) => item.isShown);

    return new ContextMenu()
      .addJoinMemberChannelOption({ isShown: canJoinMemberChannel }, () => connectChannel(currentServer.serverId, channel.channelId, canJoin, isPasswordNeeded))
      .addAddToQueueOption({ isShown: canAddToQueue, isDisabled: isInQueue }, () => addMemberToQueue(member.userId, currentServer.serverId, channel.channelId))
      .addDirectMessageOption({ isShown: !isSelf }, () => openDirectMessage(member.userId))
      .addViewProfileOption({ isShown: true }, () => openUserInfo(member.userId))
      .addAddFriendOption({ isShown: canAddFriend }, () => openApplyFriend(user.userId, member.userId))
      .addSetMuteOption({ isShown: !isSelf, isMuted }, () => (isMuted ? onUnmuteUser(member.userId) : onMuteUser(member.userId)))
      .addEditNicknameOptionWithNoIcon({ isShown: canEditNickname }, () => openEditNickname(member.userId, currentServer.serverId))
      .addSeparator()
      .addMoveToChannelOption({ isShown: canMoveToChannel }, () => moveMemberToChannel(member.userId, currentServer.serverId, currentChannel.channelId))
      .addSeparator()
      .addForbidVoiceOption({ isShown: canMuteInChannel, isVoiceMuted: member.isVoiceMuted }, () =>
        forbidMemberVoiceInChannel(member.userId, currentServer.serverId, channel.channelId, !member.isVoiceMuted),
      )
      .addForbidTextOption({ isShown: canMuteInChannel, isTextMuted: member.isTextMuted }, () =>
        forbidMemberTextInChannel(member.userId, currentServer.serverId, channel.channelId, !member.isTextMuted),
      )
      .addKickMemberFromChannelOption({ isShown: canKickFromChannel }, () => openKickMemberFromChannel(member.userId, currentServer.serverId, channel.channelId))
      .addKickMemberFromServerOption({ isShown: canKickFromServer }, () => openKickMemberFromServer(member.userId, currentServer.serverId))
      .addBlockMemberFromServerOption({ isShown: canBlockFromServer }, () => openBlockMember(member.userId, currentServer.serverId))
      .addSeparator()
      .addTerminateSelfMembershipOption({ isShown: canTerminateSelfMembership }, () => terminateMember(user.userId, currentServer.serverId, t('self')))
      .addInviteToBeMemberOption({ isShown: canInviteToBeMember }, () => openInviteMember(member.userId, currentServer.serverId))
      .addMemberManagementOption({ isShown: canOpenMemberManagement }, memberManagementItems)
      .build();
  }, [
    member,
    channel,
    user,
    currentServer,
    currentChannel,
    isMuted,
    isInQueue,
    canJoin,
    isPasswordNeeded,
    isSelf,
    canJoinMemberChannel,
    canAddToQueue,
    canAddFriend,
    canEditNickname,
    canMoveToChannel,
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

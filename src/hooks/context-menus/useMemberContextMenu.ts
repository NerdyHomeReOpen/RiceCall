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
  kickMemberFromChannel,
  openKickMemberFromServer,
  openBlockMember,
  terminateMember,
  openInviteMember,
} from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

import { useMemberManagementContextMenu } from './useMemberManagementContextMenu';

interface UseMemberContextMenuProps {
  user: Pick<Types.MyUser, 'userId' | 'globalPermissionLevel'>;
  currentServer: Pick<Types.MyServer, 'serverId' | 'properties' | 'lobbyId'>;
  currentChannel: Pick<Types.MyChannel, 'channelId' | 'properties'>;
  channel: Pick<Types.MyChannel, 'channelId' | 'name' | 'isLobby' | 'properties' | 'categoryId'>;
  member: Pick<Types.OnlineMember, 'userId' | 'name' | 'currentChannelId' | 'properties'>;
  isMuted: boolean;
  isFriend: boolean;
  isBlocked: boolean;
  isInQueue: boolean;
  isChannelQueueMode: boolean;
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
  isBlocked,
  isInQueue,
  isChannelQueueMode,
  isPasswordNeeded,
  onMuteUser,
  onUnmuteUser,
}: UseMemberContextMenuProps): Types.ContextMenuBuilder => {
  const { t } = useTranslation();
  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, channel.properties.channelPermissionLevel);
  const currentPermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, currentChannel.properties.channelPermissionLevel);
  const isSelf = member.userId === user.userId;
  const isLowerLevel = member.properties.effectivePermissionLevel < effectivePermissionLevel;
  const isEqualOrLowerLevel = member.properties.effectivePermissionLevel <= effectivePermissionLevel;
  const isInSameChannel = member.currentChannelId === currentChannel.channelId;
  const isInSameServer = member.properties.serverId === currentServer.serverId;
  const isInLobby = member.currentChannelId === currentServer.lobbyId;
  const canJoinMemberChannel = !isSelf && !isInSameChannel;
  const canAddToQueue = !isSelf && isChannelQueueMode && effectivePermissionLevel >= Permission.ChannelMod;
  const canAddFriend = !isSelf && !isFriend && !isBlocked;
  const canEditNickname = (isSelf || (effectivePermissionLevel >= Permission.ServerAdmin && isLowerLevel)) && member.properties.effectivePermissionLevel >= Permission.Member;
  const canMoveToChannel = !isSelf && !isInSameChannel && isEqualOrLowerLevel && currentPermissionLevel >= Permission.ChannelMod && effectivePermissionLevel >= Permission.ChannelMod;
  const canMuteInChannel = !isSelf && isLowerLevel && effectivePermissionLevel >= Permission.ChannelMod;
  const canKickFromChannel = !isSelf && isLowerLevel && !isInLobby && effectivePermissionLevel >= Permission.ChannelMod;
  const canKickFromServer = !isSelf && isLowerLevel && isInSameServer && effectivePermissionLevel >= Permission.ServerAdmin;
  const canBlockFromServer = !isSelf && isLowerLevel && effectivePermissionLevel >= Permission.ServerAdmin;
  const canTerminateSelfMembership = isSelf && effectivePermissionLevel >= Permission.Member && effectivePermissionLevel < Permission.ServerOwner;
  const canInviteToBeMember = !isSelf && member.properties.effectivePermissionLevel < Permission.Member && effectivePermissionLevel >= Permission.ServerAdmin;
  const canManageMember = !isSelf && isLowerLevel && member.properties.effectivePermissionLevel >= Permission.Member && effectivePermissionLevel >= Permission.ChannelMod;
  const { buildMemberManagementContextMenu } = useMemberManagementContextMenu({ user, currentServer, channel, member });

  const buildContextMenu = useCallback(() => {
    const memberManagementItems = buildMemberManagementContextMenu();
    const canOpenMemberManagement = canManageMember && memberManagementItems.some((item) => item.isShown);

    return new ContextMenu()
      .addJoinMemberChannelOption({ isShown: canJoinMemberChannel }, () => connectChannel(currentServer.serverId, channel, isPasswordNeeded))
      .addAddToQueueOption({ isShown: canAddToQueue, isDisabled: isInQueue || member.properties.isVoiceMuted }, () => addMemberToQueue(member.userId, currentServer.serverId, channel.channelId))
      .addDirectMessageOption({ isShown: !isSelf }, () => openDirectMessage(member.userId))
      .addViewProfileOption({ isShown: true }, () => openUserInfo(member.userId))
      .addAddFriendOption({ isShown: canAddFriend }, () => openApplyFriend(user.userId, member.userId))
      .addSetMuteOption({ isShown: !isSelf, isMuted }, () => (isMuted ? onUnmuteUser(member.userId) : onMuteUser(member.userId)))
      .addEditNicknameOptionWithNoIcon({ isShown: canEditNickname }, () => openEditNickname(member.userId, currentServer.serverId))
      .addSeparator()
      .addMoveToChannelOption({ isShown: canMoveToChannel }, () => moveMemberToChannel(member.userId, currentServer.serverId, currentChannel.channelId))
      .addSeparator()
      .addForbidVoiceOption({ isShown: canMuteInChannel, isVoiceMuted: member.properties.isVoiceMuted }, () =>
        forbidMemberVoiceInChannel(member.userId, currentServer.serverId, channel.channelId, !member.properties.isVoiceMuted),
      )
      .addForbidTextOption({ isShown: canMuteInChannel, isTextMuted: member.properties.isTextMuted }, () =>
        forbidMemberTextInChannel(member.userId, currentServer.serverId, channel.channelId, !member.properties.isTextMuted),
      )
      .addKickMemberFromChannelOption({ isShown: canKickFromChannel }, () => kickMemberFromChannel(member.userId, currentServer.serverId, channel.channelId, member.properties.nickname || member.name))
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

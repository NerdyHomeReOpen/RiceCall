import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import {
  connectChannel,
  addUserToQueue,
  openDirectMessage,
  openUserInfo,
  openApplyFriend,
  openEditNickname,
  moveUserToChannel,
  forbidUserVoiceInChannel,
  forbidUserTextInChannel,
  openKickMemberFromChannel,
  openKickMemberFromServer,
  openBlockMember,
  terminateMember,
  openInviteMember,
} from '@/services';

import ContextMenu from '@/utils/context-menu';

import { useMemberManagementCtxMenu } from './useMemberManagementCtxMenu';

interface UseMemberCtxMenuProps {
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

export const useMemberCtxMenu = ({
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
}: UseMemberCtxMenuProps): Types.ContextMenuBuilder => {
  const { t } = useTranslation();
  const permissionLevel = Math.max(user.permissionLevel, currentServer.permissionLevel, channel.permissionLevel);
  const currentPermissionLevel = Math.max(user.permissionLevel, currentServer.permissionLevel, currentChannel.permissionLevel);
  const isSelf = member.userId === user.userId;
  const isLowerLevel = member.permissionLevel < permissionLevel;
  const isEqualOrLowerLevel = member.permissionLevel <= permissionLevel;
  const isInSameChannel = member.currentChannelId === currentChannel.channelId;
  const isInSameServer = member.currentServerId === currentServer.serverId;
  const isInLobby = member.currentChannelId === currentServer.lobbyId;
  const canJoinUserChannel = !isSelf && !isInSameChannel;
  const canAddToQueue = !isSelf && isEqualOrLowerLevel && isChannelQueueMode && permissionLevel >= Permission.ChannelMod;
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
  const { buildMemberManagementCtxMenu } = useMemberManagementCtxMenu({ user, currentServer, channel, member });

  const buildContextMenu = useCallback(() => {
    const memberManagementItems = buildMemberManagementCtxMenu();
    const hasMemberManagementItem = memberManagementItems.some((item) => item.show);

    return new ContextMenu()
      .addJoinUserChannelOption({ show: canJoinUserChannel }, () => connectChannel(currentServer.serverId, channel.channelId, canJoin, isPasswordNeeded))
      .addAddToQueueOption({ show: canAddToQueue, disabled: isInQueue }, () => addUserToQueue(member.userId, currentServer.serverId, channel.channelId))
      .addDirectMessageOption({ show: !isSelf }, () => openDirectMessage(member.userId))
      .addViewProfileOption({ show: true }, () => openUserInfo(member.userId))
      .addAddFriendOption({ show: canAddFriend }, () => openApplyFriend(user.userId, member.userId))
      .addSetMuteOption({ show: !isSelf, isMuted }, () => (isMuted ? onUnmuteUser(member.userId) : onMuteUser(member.userId)))
      .addEditNicknameOptionWithNoIcon({ show: canEditNickname }, () => openEditNickname(member.userId, currentServer.serverId))
      .addSeparator()
      .addMoveToChannelOption({ show: canMoveToChannel }, () => moveUserToChannel(member.userId, currentServer.serverId, currentChannel.channelId))
      .addSeparator()
      .addForbidVoiceOption({ show: canMuteInChannel, isVoiceMuted: member.isVoiceMuted }, () =>
        forbidUserVoiceInChannel(member.userId, currentServer.serverId, channel.channelId, !member.isVoiceMuted),
      )
      .addForbidTextOption({ show: canMuteInChannel, isTextMuted: member.isTextMuted }, () => forbidUserTextInChannel(member.userId, currentServer.serverId, channel.channelId, !member.isTextMuted))
      .addKickUserFromChannelOption({ show: canKickFromChannel }, () => openKickMemberFromChannel(member.userId, currentServer.serverId, channel.channelId))
      .addKickUserFromServerOption({ show: canKickFromServer }, () => openKickMemberFromServer(member.userId, currentServer.serverId))
      .addBlockUserFromServerOption({ show: canBlockFromServer }, () => openBlockMember(member.userId, currentServer.serverId))
      .addSeparator()
      .addTerminateSelfMembershipOption({ show: canTerminateSelfMembership }, () => terminateMember(user.userId, currentServer.serverId, t('self')))
      .addInviteToBeMemberOption({ show: canInviteToBeMember }, () => openInviteMember(member.userId, currentServer.serverId))
      .addMemberManagementOption({ show: canManageMember && hasMemberManagementItem }, memberManagementItems)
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
    canJoinUserChannel,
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
    buildMemberManagementCtxMenu,
  ]);

  return { buildContextMenu };
};

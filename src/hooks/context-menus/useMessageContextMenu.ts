import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openDirectMessage, openUserInfo, openKickMemberFromChannel, openKickMemberFromServer, openBlockMember, openInviteMember } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

import { useMemberManagementContextMenu } from './useMemberManagementContextMenu';

interface UseMessageContextMenuProps {
  user: Pick<Types.MyUser, 'userId' | 'globalPermissionLevel'>;
  currentServer: Pick<Types.MyServer, 'serverId' | 'properties' | 'lobbyId'>;
  currentChannel: Pick<Types.MyChannel, 'channelId' | 'properties' | 'categoryId'>;
  member: Pick<Types.ChannelMessageSender, 'userId' | 'name' | 'properties'>;
  // The sender's live position: messages carry no location, so it comes from the online members (undefined once the sender left the server).
  onlineMember: Pick<Types.OnlineMember, 'currentChannelId'> | undefined;
}

export const useMessageContextMenu = ({ user, currentServer, currentChannel, member, onlineMember }: UseMessageContextMenuProps): Types.ContextMenuBuilder => {
  const permissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, currentChannel.properties.channelPermissionLevel);
  const isSelf = member.userId === user.userId;
  const isLowerLevel = member.properties.effectivePermissionLevel < permissionLevel;
  const isInSameServer = onlineMember !== undefined;
  const isInSameChannel = isInSameServer && onlineMember.currentChannelId === currentChannel.channelId;
  const isInLobby = isInSameServer && onlineMember.currentChannelId === currentServer.lobbyId;
  const canKickFromChannel = !isSelf && isLowerLevel && isInSameChannel && !isInLobby && permissionLevel >= Permission.ChannelMod;
  const canKickFromServer = !isSelf && isLowerLevel && isInSameServer && permissionLevel >= Permission.ServerAdmin;
  const canBlockFromServer = !isSelf && isLowerLevel && permissionLevel >= Permission.ServerAdmin;
  const canInviteToBeMember = !isSelf && member.properties.effectivePermissionLevel < Permission.Member && permissionLevel >= Permission.ServerAdmin;
  const canManageMember = !isSelf && isLowerLevel && member.properties.effectivePermissionLevel >= Permission.Member && permissionLevel >= Permission.ChannelMod;
  const { buildMemberManagementContextMenu } = useMemberManagementContextMenu({ user, currentServer, channel: currentChannel, member });

  const buildContextMenu = useCallback(() => {
    const memberManagementItems = buildMemberManagementContextMenu();
    const canOpenMemberManagement = canManageMember && memberManagementItems.some((item) => item.isShown);

    return new ContextMenu()
      .addDirectMessageOption({ isShown: !isSelf }, () => openDirectMessage(member.userId))
      .addViewProfileOption({ isShown: true }, () => openUserInfo(member.userId))
      .addKickMemberFromChannelOption({ isShown: canKickFromChannel }, () => openKickMemberFromChannel(user.userId, member.userId, currentServer.serverId, currentChannel.channelId))
      .addKickMemberFromServerOption({ isShown: canKickFromServer }, () => openKickMemberFromServer(member.userId, currentServer.serverId))
      .addBlockMemberFromServerOption({ isShown: canBlockFromServer }, () => openBlockMember(member.userId, currentServer.serverId))
      .addInviteToBeMemberOption({ isShown: canInviteToBeMember }, () => openInviteMember(member.userId, currentServer.serverId))
      .addMemberManagementOption({ isShown: canOpenMemberManagement }, memberManagementItems)
      .build();
  }, [user.userId, currentServer, currentChannel, member, isSelf, canKickFromChannel, canKickFromServer, canBlockFromServer, canInviteToBeMember, canManageMember, buildMemberManagementContextMenu]);

  return { buildContextMenu };
};

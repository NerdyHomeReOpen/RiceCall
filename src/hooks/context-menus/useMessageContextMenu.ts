import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openDirectMessage, openUserInfo, kickMemberFromChannel, openKickMemberFromServer, openBlockMember, openInviteMember } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

import { useMemberManagementContextMenu } from './useMemberManagementContextMenu';

interface UseMessageContextMenuProps {
  user: Pick<Types.MyUser, 'userId' | 'globalPermissionLevel'>;
  currentServer: Pick<Types.MyServer, 'serverId' | 'properties' | 'lobbyId'>;
  currentChannel: Pick<Types.MyChannel, 'channelId' | 'properties' | 'categoryId'>;
  sender: Pick<Types.ChannelMessageSender, 'userId' | 'name' | 'properties'>;
  // The sender as they are now, undefined once they left the server: a message carries no location, and its role is the one they had when they sent it.
  onlineMember: Pick<Types.OnlineMember, 'userId' | 'name' | 'currentChannelId' | 'properties'> | undefined;
}

export const useMessageContextMenu = ({ user, currentServer, currentChannel, sender, onlineMember }: UseMessageContextMenuProps): Types.ContextMenuBuilder => {
  const member = onlineMember ?? sender;
  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, currentChannel.properties.channelPermissionLevel);
  const isSelf = member.userId === user.userId;
  const isLowerLevel = member.properties.effectivePermissionLevel < effectivePermissionLevel;
  const isInSameServer = onlineMember !== undefined;
  const isInSameChannel = isInSameServer && onlineMember.currentChannelId === currentChannel.channelId;
  const isInLobby = isInSameServer && onlineMember.currentChannelId === currentServer.lobbyId;
  const canKickFromChannel = !isSelf && isLowerLevel && isInSameChannel && !isInLobby && effectivePermissionLevel >= Permission.ChannelMod;
  const canKickFromServer = !isSelf && isLowerLevel && isInSameServer && effectivePermissionLevel >= Permission.ServerAdmin;
  const canBlockFromServer = !isSelf && isLowerLevel && effectivePermissionLevel >= Permission.ServerAdmin;
  const canInviteToBeMember = !isSelf && member.properties.effectivePermissionLevel < Permission.Member && effectivePermissionLevel >= Permission.ServerAdmin;
  const canManageMember = !isSelf && isLowerLevel && member.properties.effectivePermissionLevel >= Permission.Member && effectivePermissionLevel >= Permission.ChannelMod;
  const { buildMemberManagementContextMenu } = useMemberManagementContextMenu({ user, currentServer, channel: currentChannel, member });

  const buildContextMenu = useCallback(() => {
    const memberManagementItems = buildMemberManagementContextMenu();
    const canOpenMemberManagement = canManageMember && memberManagementItems.some((item) => item.isShown);

    return new ContextMenu()
      .addDirectMessageOption({ isShown: !isSelf }, () => openDirectMessage(member.userId))
      .addViewProfileOption({ isShown: true }, () => openUserInfo(member.userId))
      .addKickMemberFromChannelOption({ isShown: canKickFromChannel }, () =>
        kickMemberFromChannel(member.userId, currentServer.serverId, currentChannel.channelId, member.properties.nickname || member.name),
      )
      .addKickMemberFromServerOption({ isShown: canKickFromServer }, () => openKickMemberFromServer(member.userId, currentServer.serverId))
      .addBlockMemberFromServerOption({ isShown: canBlockFromServer }, () => openBlockMember(member.userId, currentServer.serverId))
      .addInviteToBeMemberOption({ isShown: canInviteToBeMember }, () => openInviteMember(member.userId, currentServer.serverId))
      .addMemberManagementOption({ isShown: canOpenMemberManagement }, memberManagementItems)
      .build();
  }, [currentServer, currentChannel, member, isSelf, canKickFromChannel, canKickFromServer, canBlockFromServer, canInviteToBeMember, canManageMember, buildMemberManagementContextMenu]);

  return { buildContextMenu };
};

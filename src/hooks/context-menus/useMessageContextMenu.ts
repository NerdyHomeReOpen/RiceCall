import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openDirectMessage, openUserInfo, openKickMemberFromChannel, openKickMemberFromServer, openBlockMember, openInviteMember } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

import { useMemberManagementContextMenu } from '@/hooks/context-menus/useMemberManagementContextMenu';

interface UseMessageContextMenuProps {
  user: Pick<Types.User, 'userId' | 'permissionLevel'>;
  currentServer: Pick<Types.Server, 'serverId' | 'permissionLevel' | 'lobbyId'>;
  currentChannel: Pick<Types.Channel, 'channelId' | 'permissionLevel' | 'categoryId'>;
  member: Pick<Types.ChannelMessage, 'userId' | 'permissionLevel' | 'name' | 'currentServerId' | 'currentChannelId'>;
}

export const useMessageContextMenu = ({ user, currentServer, currentChannel, member }: UseMessageContextMenuProps): Types.ContextMenuBuilder => {
  const permissionLevel = Math.max(user.permissionLevel, currentServer.permissionLevel, currentChannel.permissionLevel);
  const isSelf = member.userId === user.userId;
  const isLowerLevel = member.permissionLevel < permissionLevel;
  const isInSameServer = member.currentServerId === currentServer.serverId;
  const isInSameChannel = member.currentChannelId === currentChannel.channelId;
  const isInLobby = member.currentChannelId === currentServer.lobbyId;
  const canKickFromChannel = !isSelf && isLowerLevel && isInSameChannel && !isInLobby && permissionLevel >= Permission.ChannelMod;
  const canKickFromServer = !isSelf && isLowerLevel && isInSameServer && permissionLevel >= Permission.ServerAdmin;
  const canBlockFromServer = !isSelf && isLowerLevel && permissionLevel >= Permission.ServerAdmin;
  const canInviteToBeMember = !isSelf && member.permissionLevel < Permission.Member && permissionLevel >= Permission.ServerAdmin;
  const canManageMember = !isSelf && isLowerLevel && member.permissionLevel >= Permission.Member && permissionLevel >= Permission.ChannelMod;
  const { buildMemberManagementContextMenu } = useMemberManagementContextMenu({ user, currentServer, channel: currentChannel, member });

  const buildContextMenu = useCallback(() => {
    const memberManagementItems = buildMemberManagementContextMenu();
    const canOpenMemberManagement = canManageMember && memberManagementItems.some((item) => item.isShown);

    return new ContextMenu()
      .addDirectMessageOption({ isShown: !isSelf }, () => openDirectMessage(member.userId))
      .addViewProfileOption({ isShown: true }, () => openUserInfo(member.userId))
      .addKickMemberFromChannelOption({ isShown: canKickFromChannel }, () => openKickMemberFromChannel(member.userId, currentServer.serverId, currentChannel.channelId))
      .addKickMemberFromServerOption({ isShown: canKickFromServer }, () => openKickMemberFromServer(member.userId, currentServer.serverId))
      .addBlockMemberFromServerOption({ isShown: canBlockFromServer }, () => openBlockMember(member.userId, currentServer.serverId))
      .addInviteToBeMemberOption({ isShown: canInviteToBeMember }, () => openInviteMember(member.userId, currentServer.serverId))
      .addMemberManagementOption({ isShown: canOpenMemberManagement }, memberManagementItems)
      .build();
  }, [currentServer, currentChannel, member, isSelf, canKickFromChannel, canKickFromServer, canBlockFromServer, canInviteToBeMember, canManageMember, buildMemberManagementContextMenu]);

  return { buildContextMenu };
};

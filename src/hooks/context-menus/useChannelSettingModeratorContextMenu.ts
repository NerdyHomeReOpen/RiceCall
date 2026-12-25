import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { ContextMenu } from '@/utils/context-menu';

import { openDirectMessage, openUserInfo, openEditNickname, openBlockMember, terminateMember, editChannelPermission, editServerPermission } from '@/actions';

interface UseChannelSettingModeratorContextMenuProps {
  user: Pick<Types.User, 'userId'>;
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId' | 'categoryId'>;
  moderator: Pick<Types.Member<Types.ServerMember & Types.ChannelMember>, 'userId' | 'name' | 'properties'>;
  permissionLevel: Types.Permission;
}

export const useChannelSettingModeratorContextMenu = ({ user, server, channel, moderator, permissionLevel }: UseChannelSettingModeratorContextMenuProps): Types.ContextMenuBuilder => {
  const isSelf = moderator.userId === user.userId;
  const isLowerLevel = moderator.properties.channelPermissionLevel < permissionLevel;
  const isModeratorChannelMod = moderator.properties.channelPermissionLevel >= Permission.ChannelMod;
  const isModeratorChannelAdmin = moderator.properties.channelPermissionLevel >= Permission.ChannelAdmin;
  const isModeratorServerAdmin = moderator.properties.channelPermissionLevel >= Permission.ServerAdmin;
  const canEditNickname = (isSelf || (permissionLevel >= Permission.ServerAdmin && isLowerLevel)) && moderator.properties.channelPermissionLevel >= Permission.Member;
  const canBlockFromServer = !isSelf && isLowerLevel && permissionLevel >= Permission.ServerAdmin;
  const canManageMember = !isSelf && isLowerLevel && moderator.properties.channelPermissionLevel >= Permission.Member && permissionLevel >= Permission.ChannelMod;

  const canTerminateMember =
    !isSelf &&
    isLowerLevel &&
    moderator.properties.channelPermissionLevel >= Permission.Member &&
    moderator.properties.channelPermissionLevel < Permission.ServerOwner &&
    permissionLevel >= Permission.ServerAdmin;

  const canSetChannelMod = !!channel.categoryId && permissionLevel >= Permission.ChannelAdmin && moderator.properties.channelPermissionLevel < Permission.ChannelAdmin;
  const canSetChannelAdmin = permissionLevel >= Permission.ServerAdmin && moderator.properties.channelPermissionLevel < Permission.ServerAdmin;
  const canSetServerAdmin = permissionLevel >= Permission.ServerOwner && moderator.properties.channelPermissionLevel < Permission.ServerOwner;

  const buildContextMenu = useCallback(() => {
    const memberManagementItems = new ContextMenu()
      .addTerminateMemberOption({ isShown: canTerminateMember }, () => terminateMember(moderator.userId, server.serverId, moderator.name))
      .addSetChannelModOption({ isShown: canSetChannelMod, isChannelMod: isModeratorChannelMod }, () =>
        isModeratorChannelMod
          ? editChannelPermission(moderator.userId, server.serverId, channel.channelId, { permissionLevel: Permission.Member })
          : editChannelPermission(moderator.userId, server.serverId, channel.channelId, { permissionLevel: Permission.ChannelMod }),
      )
      .addSetChannelAdminOption({ isShown: canSetChannelAdmin, isChannelAdmin: isModeratorChannelAdmin }, () =>
        isModeratorChannelAdmin
          ? editChannelPermission(moderator.userId, server.serverId, channel.categoryId || channel.channelId, { permissionLevel: Permission.Member })
          : editChannelPermission(moderator.userId, server.serverId, channel.categoryId || channel.channelId, { permissionLevel: Permission.ChannelAdmin }),
      )
      .addSetServerAdminOption({ isShown: canSetServerAdmin, isServerAdmin: isModeratorServerAdmin }, () =>
        isModeratorServerAdmin
          ? editServerPermission(moderator.userId, server.serverId, { permissionLevel: Permission.Member })
          : editServerPermission(moderator.userId, server.serverId, { permissionLevel: Permission.ServerAdmin }),
      )
      .build();

    const canOpenMemberManagement = canManageMember && memberManagementItems.some((item) => item.isShown);

    return new ContextMenu()
      .addDirectMessageOption({ isShown: !isSelf }, () => openDirectMessage(moderator.userId))
      .addViewProfileOption({ isShown: true }, () => openUserInfo(moderator.userId))
      .addEditNicknameOption({ isShown: canEditNickname }, () => openEditNickname(moderator.userId, server.serverId))
      .addBlockMemberFromServerOption({ isShown: canBlockFromServer }, () => openBlockMember(moderator.userId, server.serverId))
      .addSeparator()
      .addMemberManagementOption({ isShown: canOpenMemberManagement }, memberManagementItems)
      .build();
  }, [
    server.serverId,
    channel,
    moderator,
    isSelf,
    isModeratorChannelMod,
    isModeratorChannelAdmin,
    isModeratorServerAdmin,
    canEditNickname,
    canBlockFromServer,
    canManageMember,
    canTerminateMember,
    canSetChannelMod,
    canSetChannelAdmin,
    canSetServerAdmin,
  ]);

  return { buildContextMenu };
};

import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { ContextMenu } from '@/utils/context-menu';

import { openDirectMessage, openUserInfo, openEditNickname, openBlockMember, terminateMember, editServerPermission } from '@/actions';

interface UseServerSettingMemberContextMenuProps {
  user: Pick<Types.User, 'userId'>;
  server: Pick<Types.Server, 'serverId'>;
  member: Pick<Types.Member, 'userId' | 'name' | 'properties'>;
  effectivePermissionLevel: Types.Permission;
}

export const useServerSettingMemberContextMenu = ({ user, server, member, effectivePermissionLevel }: UseServerSettingMemberContextMenuProps): Types.ContextMenuBuilder => {
  const isSelf = member.userId === user.userId;
  const isLowerLevel = member.properties.serverPermissionLevel < effectivePermissionLevel;
  const isMemberServerAdmin = member.properties.serverPermissionLevel >= Permission.ServerAdmin;
  const canEditNickname = (isSelf || (effectivePermissionLevel >= Permission.ServerAdmin && isLowerLevel)) && member.properties.serverPermissionLevel >= Permission.Member;
  const canBlockFromServer = !isSelf && isLowerLevel && effectivePermissionLevel >= Permission.ServerAdmin;
  const canManageMember = !isSelf && isLowerLevel && member.properties.serverPermissionLevel >= Permission.Member && effectivePermissionLevel >= Permission.ChannelMod;

  const canTerminateMember =
    !isSelf &&
    isLowerLevel &&
    member.properties.serverPermissionLevel >= Permission.Member &&
    member.properties.serverPermissionLevel < Permission.ServerOwner &&
    effectivePermissionLevel >= Permission.ServerAdmin;

  const canSetServerAdmin = effectivePermissionLevel >= Permission.ServerOwner && member.properties.serverPermissionLevel < Permission.ServerOwner;

  const buildContextMenu = useCallback(() => {
    const memberManagementItems = new ContextMenu()
      .addTerminateMemberOption({ isShown: canTerminateMember }, () => terminateMember(member.userId, server.serverId, member.name))
      .addSetServerAdminOption({ isShown: canSetServerAdmin, isServerAdmin: isMemberServerAdmin }, () =>
        isMemberServerAdmin
          ? editServerPermission(member.userId, server.serverId, { permissionLevel: Permission.Member })
          : editServerPermission(member.userId, server.serverId, { permissionLevel: Permission.ServerAdmin }),
      )
      .build();

    const canOpenMemberManagement = canManageMember && memberManagementItems.some((item) => item.isShown);

    return new ContextMenu()
      .addDirectMessageOption({ isShown: !isSelf }, () => openDirectMessage(member.userId))
      .addViewProfileOption({ isShown: true }, () => openUserInfo(member.userId))
      .addEditNicknameOption({ isShown: canEditNickname }, () => openEditNickname(member.userId, server.serverId))
      .addBlockMemberFromServerOption({ isShown: canBlockFromServer }, () => openBlockMember(member.userId, server.serverId))
      .addSeparator()
      .addMemberManagementOption({ isShown: canOpenMemberManagement }, memberManagementItems)
      .build();
  }, [server.serverId, member, isSelf, isMemberServerAdmin, canEditNickname, canBlockFromServer, canManageMember, canTerminateMember, canSetServerAdmin]);

  return { buildContextMenu };
};

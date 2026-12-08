import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { ContextMenu } from '@/utils/context-menu';

import { openDirectMessage, openUserInfo, openEditNickname, openBlockMember, terminateMember, editServerPermission } from '@/actions';

interface UseServerSettingMemberContextMenuProps {
  user: Pick<Types.User, 'userId'>;
  server: Pick<Types.Server, 'serverId'>;
  member: Pick<Types.Member, 'userId' | 'name' | 'permissionLevel'>;
  permissionLevel: Types.Permission;
}

export const useServerSettingMemberContextMenu = ({ user, server, member, permissionLevel }: UseServerSettingMemberContextMenuProps): Types.ContextMenuBuilder => {
  const isSelf = member.userId === user.userId;
  const isLowerLevel = member.permissionLevel < permissionLevel;
  const isMemberServerAdmin = member.permissionLevel >= Permission.ServerAdmin;
  const canEditNickname = (isSelf || (permissionLevel >= Permission.ServerAdmin && isLowerLevel)) && member.permissionLevel >= Permission.Member;
  const canBlockFromServer = !isSelf && isLowerLevel && permissionLevel >= Permission.ServerAdmin;
  const canManageMember = !isSelf && isLowerLevel && member.permissionLevel >= Permission.Member && permissionLevel >= Permission.ChannelMod;
  const canTerminateMember = !isSelf && isLowerLevel && member.permissionLevel >= Permission.Member && member.permissionLevel < Permission.ServerOwner && permissionLevel >= Permission.ServerAdmin;
  const canSetServerAdmin = permissionLevel >= Permission.ServerOwner && member.permissionLevel < Permission.ServerOwner;

  const buildContextMenu = useCallback(() => {
    const memberManagementItems = new ContextMenu()
      .addTerminateMemberOption({ show: canTerminateMember }, () => terminateMember(member.userId, server.serverId, member.name))
      .addSetServerAdminOption({ show: canSetServerAdmin, isServerAdmin: isMemberServerAdmin }, () =>
        isMemberServerAdmin
          ? editServerPermission(member.userId, server.serverId, { permissionLevel: Permission.Member })
          : editServerPermission(member.userId, server.serverId, { permissionLevel: Permission.ServerAdmin }),
      )
      .build();

    const canOpenMemberManagement = canManageMember && memberManagementItems.some((item) => item.show);

    return new ContextMenu()
      .addDirectMessageOption({ show: !isSelf }, () => openDirectMessage(member.userId))
      .addViewProfileOption({ show: true }, () => openUserInfo(member.userId))
      .addEditNicknameOption({ show: canEditNickname }, () => openEditNickname(member.userId, server.serverId))
      .addBlockMemberFromServerOption({ show: canBlockFromServer }, () => openBlockMember(member.userId, server.serverId))
      .addSeparator()
      .addMemberManagementOption({ show: canOpenMemberManagement }, memberManagementItems)
      .build();
  }, [server.serverId, member, isSelf, isMemberServerAdmin, canEditNickname, canBlockFromServer, canManageMember, canTerminateMember, canSetServerAdmin]);

  return { buildContextMenu };
};

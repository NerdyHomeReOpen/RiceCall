import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { ContextMenu } from '@/utils/context-menu';

import { terminateMember, editChannelPermission, editServerPermission } from '@/actions';

interface UseMemberManagementContextMenuProps {
  user: Pick<Types.MyUser, 'userId' | 'globalPermissionLevel'>;
  currentServer: Pick<Types.MyServer, 'serverId' | 'properties'>;
  channel: Pick<Types.MyChannel, 'channelId' | 'categoryId' | 'properties'>;
  member: Pick<Types.User, 'userId' | 'name'> & { properties: Pick<Types.ServerOnlineMember, 'effectivePermissionLevel'> };
}

export type UseMemberManagementContextMenuResult = { buildMemberManagementContextMenu: () => Types.ContextMenuItem[] };

export const useMemberManagementContextMenu = ({ user, currentServer, channel, member }: UseMemberManagementContextMenuProps): UseMemberManagementContextMenuResult => {
  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, channel.properties.channelPermissionLevel);
  const isSelf = user.userId === member.userId;
  const isLowerLevel = member.properties.effectivePermissionLevel < effectivePermissionLevel;
  const isMemberChannelMod = member.properties.effectivePermissionLevel >= Permission.ChannelMod;
  const isMemberChannelAdmin = member.properties.effectivePermissionLevel >= Permission.ChannelAdmin;
  const isMemberServerAdmin = member.properties.effectivePermissionLevel >= Permission.ServerAdmin;

  const canTerminateMember =
    !isSelf &&
    isLowerLevel &&
    member.properties.effectivePermissionLevel >= Permission.Member &&
    member.properties.effectivePermissionLevel < Permission.ServerOwner &&
    effectivePermissionLevel >= Permission.ServerAdmin;

  const canSetChannelMod = !!channel.categoryId && effectivePermissionLevel >= Permission.ChannelAdmin && member.properties.effectivePermissionLevel < Permission.ChannelAdmin;
  const canSetChannelAdmin = effectivePermissionLevel >= Permission.ServerAdmin && member.properties.effectivePermissionLevel < Permission.ServerAdmin;
  const canSetServerAdmin = effectivePermissionLevel >= Permission.ServerOwner && member.properties.effectivePermissionLevel < Permission.ServerOwner;

  const buildMemberManagementContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addTerminateMemberOption({ isShown: canTerminateMember }, () => terminateMember(member.userId, currentServer.serverId, member.name))
        .addSetChannelModOption({ isShown: canSetChannelMod, isChannelMod: isMemberChannelMod }, () =>
          isMemberChannelMod
            ? editChannelPermission(member.userId, currentServer.serverId, channel.channelId, { permissionLevel: Permission.Member })
            : editChannelPermission(member.userId, currentServer.serverId, channel.channelId, { permissionLevel: Permission.ChannelMod }),
        )
        .addSetChannelAdminOption({ isShown: canSetChannelAdmin, isChannelAdmin: isMemberChannelAdmin }, () =>
          isMemberChannelAdmin
            ? editChannelPermission(member.userId, currentServer.serverId, channel.categoryId || channel.channelId, { permissionLevel: Permission.Member })
            : editChannelPermission(member.userId, currentServer.serverId, channel.categoryId || channel.channelId, { permissionLevel: Permission.ChannelAdmin }),
        )
        .addSetServerAdminOption({ isShown: canSetServerAdmin, isServerAdmin: isMemberServerAdmin }, () =>
          isMemberServerAdmin
            ? editServerPermission(member.userId, currentServer.serverId, { permissionLevel: Permission.Member })
            : editServerPermission(member.userId, currentServer.serverId, { permissionLevel: Permission.ServerAdmin }),
        )
        .build(),
    [currentServer, channel, member, isMemberChannelMod, isMemberChannelAdmin, isMemberServerAdmin, canTerminateMember, canSetChannelMod, canSetChannelAdmin, canSetServerAdmin],
  );

  return { buildMemberManagementContextMenu };
};

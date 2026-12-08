import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { ContextMenu } from '@/utils/context-menu';

import { terminateMember, editChannelPermission, editServerPermission } from '@/services';

interface UseMemberManagementCtxMenuProps {
  user: Pick<Types.User, 'userId' | 'permissionLevel'>;
  currentServer: Pick<Types.Server, 'serverId' | 'permissionLevel'>;
  channel: Pick<Types.Channel | Types.Category, 'channelId' | 'categoryId' | 'permissionLevel'>;
  member: Pick<Types.OnlineMember | Types.ChannelMessage, 'userId' | 'permissionLevel' | 'name'>;
}

export type UseMemberManagementCtxMenuResult = { buildMemberManagementCtxMenu: () => Types.ContextMenuItem[] };

export const useMemberManagementCtxMenu = ({ user, currentServer, channel, member }: UseMemberManagementCtxMenuProps): UseMemberManagementCtxMenuResult => {
  const permissionLevel = Math.max(user.permissionLevel, currentServer.permissionLevel, channel.permissionLevel);
  const isSelf = user.userId === member.userId;
  const isLowerLevel = member.permissionLevel < permissionLevel;
  const isMemberChannelMod = member.permissionLevel >= Permission.ChannelMod;
  const isMemberChannelAdmin = member.permissionLevel >= Permission.ChannelAdmin;
  const isMemberServerAdmin = member.permissionLevel >= Permission.ServerAdmin;
  const canTerminateMember = !isSelf && isLowerLevel && member.permissionLevel >= Permission.Member && member.permissionLevel < Permission.ServerOwner && permissionLevel >= Permission.ServerAdmin;
  const canSetChannelMod = !!channel.categoryId && permissionLevel >= Permission.ChannelAdmin && member.permissionLevel < Permission.ChannelAdmin;
  const canSetChannelAdmin = permissionLevel >= Permission.ServerAdmin && member.permissionLevel < Permission.ServerAdmin;
  const canSetServerAdmin = permissionLevel >= Permission.ServerOwner && member.permissionLevel < Permission.ServerOwner;

  const buildMemberManagementCtxMenu = useCallback(
    () =>
      new ContextMenu()
        .addTerminateMemberOption({ show: canTerminateMember }, () => terminateMember(member.userId, currentServer.serverId, member.name))
        .addSetChannelModOption({ show: canSetChannelMod, isChannelMod: isMemberChannelMod }, () =>
          isMemberChannelMod
            ? editChannelPermission(member.userId, currentServer.serverId, channel.channelId, { permissionLevel: Permission.Member })
            : editChannelPermission(member.userId, currentServer.serverId, channel.channelId, { permissionLevel: Permission.ChannelMod }),
        )
        .addSetChannelAdminOption({ show: canSetChannelAdmin, isChannelAdmin: isMemberChannelAdmin }, () =>
          isMemberChannelAdmin
            ? editChannelPermission(member.userId, currentServer.serverId, channel.categoryId || channel.channelId, { permissionLevel: Permission.Member })
            : editChannelPermission(member.userId, currentServer.serverId, channel.categoryId || channel.channelId, { permissionLevel: Permission.ChannelAdmin }),
        )
        .addSetServerAdminOption({ show: canSetServerAdmin, isServerAdmin: isMemberServerAdmin }, () =>
          isMemberServerAdmin
            ? editServerPermission(member.userId, currentServer.serverId, { permissionLevel: Permission.Member })
            : editServerPermission(member.userId, currentServer.serverId, { permissionLevel: Permission.ServerAdmin }),
        )
        .build(),
    [currentServer, channel, member, isMemberChannelMod, isMemberChannelAdmin, isMemberServerAdmin, canTerminateMember, canSetChannelMod, canSetChannelAdmin, canSetServerAdmin],
  );

  return { buildMemberManagementCtxMenu };
};

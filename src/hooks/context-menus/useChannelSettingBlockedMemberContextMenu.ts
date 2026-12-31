import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openUserInfo, unblockMemberFromChannel } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseChannelSettingBlockedMemberContextMenuProps {
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId'>;
  member: Pick<Types.Member<Types.ServerMember & Types.ChannelMember>, 'userId' | 'name' | 'properties'>;
  permissionLevel: Types.Permission;
}

export const useChannelSettingBlockedMemberContextMenu = ({ server, channel, member, permissionLevel }: UseChannelSettingBlockedMemberContextMenuProps): Types.ContextMenuBuilder => {
  const { serverPermissionLevel, channelPermissionLevel } = member.properties;
  const canUnblock = permissionLevel >= Permission.ChannelMod && permissionLevel > Math.max(serverPermissionLevel, channelPermissionLevel);

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addViewProfileOption({ isShown: true }, () => openUserInfo(member.userId))
        .addUnblockMemberFromChannelOption({ isShown: canUnblock }, () => unblockMemberFromChannel(member.userId, server.serverId, channel.channelId, member.name))
        .build(),
    [server.serverId, channel.channelId, member, canUnblock],
  );

  return { buildContextMenu };
};

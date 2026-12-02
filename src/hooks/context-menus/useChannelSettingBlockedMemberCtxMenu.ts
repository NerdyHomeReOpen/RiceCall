import { useCallback } from 'react';

import type * as Types from '@/types';

import { openUserInfo, unblockUserFromChannel } from '@/services';

import ContextMenu from '@/utils/context-menu';

interface UseChannelSettingBlockedMemberCtxMenuProps {
  user: Pick<Types.User, 'userId'>;
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId'>;
  member: Pick<Types.Member, 'userId' | 'name'>;
}

export const useChannelSettingBlockedMemberCtxMenu = ({ user, server, channel, member }: UseChannelSettingBlockedMemberCtxMenuProps): Types.ContextMenuBuilder => {
  const isSelf = member.userId === user.userId;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addViewProfileOption({ show: !isSelf }, () => openUserInfo(member.userId))
        .addUnblockUserFromChannelOption({ show: true }, () => unblockUserFromChannel(member.userId, server.serverId, channel.channelId, member.name))
        .build(),
    [server.serverId, channel.channelId, member, isSelf],
  );

  return { buildContextMenu };
};

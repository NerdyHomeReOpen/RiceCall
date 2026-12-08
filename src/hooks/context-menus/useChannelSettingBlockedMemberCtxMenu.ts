import { useCallback } from 'react';

import type * as Types from '@/types';

import { openUserInfo, unblockUserFromChannel } from '@/services';

import { ContextMenu } from '@/utils/context-menu';

interface UseChannelSettingBlockedMemberCtxMenuProps {
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId'>;
  member: Pick<Types.Member, 'userId' | 'name'>;
}

export const useChannelSettingBlockedMemberCtxMenu = ({ server, channel, member }: UseChannelSettingBlockedMemberCtxMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addViewProfileOption({ show: true }, () => openUserInfo(member.userId))
        .addUnblockUserFromChannelOption({ show: true }, () => unblockUserFromChannel(member.userId, server.serverId, channel.channelId, member.name))
        .build(),
    [server.serverId, channel.channelId, member],
  );

  return { buildContextMenu };
};

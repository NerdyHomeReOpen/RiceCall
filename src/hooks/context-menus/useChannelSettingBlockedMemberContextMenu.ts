import { useCallback } from 'react';

import type * as Types from '@/types';

import { openUserInfo, unblockMemberFromChannel } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseChannelSettingBlockedMemberContextMenuProps {
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId'>;
  member: Pick<Types.Member, 'userId' | 'name'>;
}

export const useChannelSettingBlockedMemberContextMenu = ({ server, channel, member }: UseChannelSettingBlockedMemberContextMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addViewProfileOption({ isShown: true }, () => openUserInfo(member.userId))
        .addUnblockMemberFromChannelOption({ isShown: true }, () => unblockMemberFromChannel(member.userId, server.serverId, channel.channelId, member.name))
        .build(),
    [server.serverId, channel.channelId, member],
  );

  return { buildContextMenu };
};

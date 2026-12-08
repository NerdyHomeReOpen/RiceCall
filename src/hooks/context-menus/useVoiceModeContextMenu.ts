import { useCallback } from 'react';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { editChannel, controlQueue } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseVoiceModeContextMenuProps {
  currentServer: Pick<Types.Server, 'serverId'>;
  currentChannel: Pick<Types.Channel, 'channelId' | 'voiceMode' | 'forbidQueue'>;
  permissionLevel: Types.Permission;
  isQueueControlled: boolean;
}

export const useVoiceModeContextMenu = ({ currentServer, currentChannel, permissionLevel, isQueueControlled }: UseVoiceModeContextMenuProps): Types.ContextMenuBuilder => {
  const isCurrentChannelFreeMode = currentChannel.voiceMode === 'free';
  const isCurrentChannelAdminMode = currentChannel.voiceMode === 'admin';
  const isCurrentChannelQueueMode = currentChannel.voiceMode === 'queue';
  const isChannelMod = permissionLevel >= Permission.ChannelMod;

  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addFreeSpeechOption({ isShown: isChannelMod, isFreeMode: isCurrentChannelFreeMode }, () => editChannel(currentServer.serverId, currentChannel.channelId, { voiceMode: 'free' }))
        .addAdminSpeechOption({ isShown: isChannelMod, isAdminMode: isCurrentChannelAdminMode }, () => editChannel(currentServer.serverId, currentChannel.channelId, { voiceMode: 'admin' }))
        .addQueueSpeechOption(
          { isShown: isChannelMod, isQueueMode: isCurrentChannelQueueMode },
          () => editChannel(currentServer.serverId, currentChannel.channelId, { voiceMode: 'queue' }),
          new ContextMenu()
            .addForbidQueueOption({ isShown: isChannelMod, isQueueForbidden: currentChannel.forbidQueue }, () =>
              editChannel(currentServer.serverId, currentChannel.channelId, { forbidQueue: !currentChannel.forbidQueue }),
            )
            .addControlQueueOption({ isShown: isChannelMod, isQueueControlled }, () => controlQueue(currentServer.serverId, currentChannel.channelId))
            .build(),
        )
        .build(),
    [isChannelMod, isCurrentChannelFreeMode, isCurrentChannelAdminMode, isCurrentChannelQueueMode, currentServer.serverId, currentChannel.channelId, currentChannel.forbidQueue, isQueueControlled],
  );

  return { buildContextMenu };
};

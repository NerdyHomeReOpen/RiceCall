import { useCallback } from 'react';

import type * as Types from '@/types';

import { openChannelEvent } from '@/services';

import { ContextMenu } from '@/utils/context-menu';

interface UseMessageAreaCtxMenuProps {
  isAnnouncementVisible: boolean;
  onOpenAnnouncement: () => void;
  onClearMessages: () => void;
}

export const useMessageAreaCtxMenu = ({ isAnnouncementVisible, onOpenAnnouncement, onClearMessages }: UseMessageAreaCtxMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addCleanUpMessageOption(onClearMessages)
        .addOpenChannelEventOption(() => openChannelEvent())
        .addOpenAnnouncementOption({ show: !isAnnouncementVisible }, onOpenAnnouncement)
        .build(),
    [isAnnouncementVisible, onClearMessages, onOpenAnnouncement],
  );

  return { buildContextMenu };
};

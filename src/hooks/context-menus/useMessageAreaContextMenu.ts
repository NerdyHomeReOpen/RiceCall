import { useCallback } from 'react';

import type * as Types from '@/types';

import { openChannelEvent } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UseMessageAreaContextMenuProps {
  isAnnouncementVisible: boolean;
  onOpenAnnouncement: () => void;
  onClearMessages: () => void;
}

export const useMessageAreaContextMenu = ({ isAnnouncementVisible, onOpenAnnouncement, onClearMessages }: UseMessageAreaContextMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(
    () =>
      new ContextMenu()
        .addCleanUpMessageOption(onClearMessages)
        .addOpenChannelEventOption(() => openChannelEvent())
        .addOpenAnnouncementOption({ isShown: !isAnnouncementVisible }, onOpenAnnouncement)
        .build(),
    [isAnnouncementVisible, onClearMessages, onOpenAnnouncement],
  );

  return { buildContextMenu };
};

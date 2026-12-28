import type { RefObject } from 'react';
import { useCallback } from 'react';

import type * as Types from '@/types';

import { openChannelEvent } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';
import { getSelectedText } from '@/utils/selection';

interface UseMessageAreaContextMenuProps {
  messageAreaRef: RefObject<HTMLElement | null>;
  isAnnouncementVisible: boolean;
  onOpenAnnouncement: () => void;
  onClearMessages: () => void;
}

export const useMessageAreaContextMenu = ({ messageAreaRef, isAnnouncementVisible, onOpenAnnouncement, onClearMessages }: UseMessageAreaContextMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(() => {
    const selectedText = getSelectedText(messageAreaRef.current);

    return new ContextMenu()
      .addCopyOption({ isShown: selectedText !== '', isDisabled: false }, () => void navigator.clipboard.writeText(selectedText))
      .addSeparator()
      .addCleanUpMessageOption(onClearMessages)
      .addOpenChannelEventOption(() => openChannelEvent())
      .addOpenAnnouncementOption({ isShown: !isAnnouncementVisible }, onOpenAnnouncement)
      .build();
  }, [messageAreaRef, isAnnouncementVisible, onClearMessages, onOpenAnnouncement]);

  return { buildContextMenu };
};

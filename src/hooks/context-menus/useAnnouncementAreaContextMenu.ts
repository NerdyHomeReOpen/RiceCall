import { useCallback } from 'react';

import type * as Types from '@/types';

import { ContextMenu } from '@/utils/context-menu';

interface UseAnnouncementAreaContextMenuProps {
  onCloseAnnouncement: () => void;
}

export const useAnnouncementAreaContextMenu = ({ onCloseAnnouncement }: UseAnnouncementAreaContextMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(() => new ContextMenu().addCloseAnnouncementOption(onCloseAnnouncement).build(), [onCloseAnnouncement]);
  return { buildContextMenu };
};

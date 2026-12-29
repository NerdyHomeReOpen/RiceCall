import type { RefObject } from 'react';
import { useCallback } from 'react';

import type * as Types from '@/types';

import { ContextMenu } from '@/utils/context-menu';
import { getSelectedText } from '@/utils/selection';

interface UseDirectMessageAreaContextMenuProps {
  messageAreaRef: RefObject<HTMLElement | null>;
}

export const useDirectMessageAreaContextMenu = ({ messageAreaRef }: UseDirectMessageAreaContextMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(() => {
    const selectedText = getSelectedText(messageAreaRef.current);
    return new ContextMenu().addCopyOption({ isShown: selectedText !== '', isDisabled: false }, () => void navigator.clipboard.writeText(selectedText)).build();
  }, [messageAreaRef]);

  return { buildContextMenu };
};

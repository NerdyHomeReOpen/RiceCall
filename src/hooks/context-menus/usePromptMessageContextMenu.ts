import { useCallback } from 'react';

import type * as Types from '@/types';

import { openUserInfo } from '@/actions';

import { ContextMenu } from '@/utils/context-menu';

interface UsePromptMessageContextMenuProps {
  contentMetadata: Types.PromptMessage['contentMetadata'];
}

export const usePromptMessageContextMenu = ({ contentMetadata }: UsePromptMessageContextMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(
    () => (contentMetadata && contentMetadata.userId ? new ContextMenu().addViewProfileOption({ isShown: true }, () => openUserInfo(contentMetadata.userId)).build() : []),
    [contentMetadata],
  );

  return { buildContextMenu };
};

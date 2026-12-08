import { useCallback } from 'react';

import type * as Types from '@/types';

import { openUserInfo } from '@/services';

import { ContextMenu } from '@/utils/context-menu';

interface UsePromptMessageCtxMenuProps {
  contentMetadata: Types.PromptMessage['contentMetadata'];
}

export const usePromptMessageCtxMenu = ({ contentMetadata }: UsePromptMessageCtxMenuProps): Types.ContextMenuBuilder => {
  const buildContextMenu = useCallback(
    () => (contentMetadata && contentMetadata.userId ? new ContextMenu().addViewProfileOption({ show: true }, () => openUserInfo(contentMetadata.userId)).build() : []),
    [contentMetadata],
  );

  return { buildContextMenu };
};

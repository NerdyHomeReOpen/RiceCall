import { useCallback } from 'react';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { ContextMenu } from '@/utils/context-menu';

export const useTextFieldContextMenu = (): { buildContextMenu: (state: Types.TextFieldMenuState) => Types.ContextMenuItem[] } => {
  const buildContextMenu = useCallback(
    ({ canCut, canCopy, canPaste, canDelete }: Types.TextFieldMenuState) =>
      new ContextMenu()
        .addCutOption({ isDisabled: !canCut }, () => ipc.textField.edit('cut'))
        .addCopyOption({ isShown: true, isDisabled: !canCopy }, () => ipc.textField.edit('copy'))
        .addPasteOption({ isDisabled: !canPaste }, () => ipc.textField.edit('paste'))
        .addDeleteOption({ isDisabled: !canDelete }, () => ipc.textField.edit('delete'))
        .addSelectAllOption(() => ipc.textField.edit('selectAll'))
        .build(),
    [],
  );

  return { buildContextMenu };
};

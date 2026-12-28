import { useEffect } from 'react';

import * as ipc from '@/main/ipc';

import { useTextFieldContextMenu } from '@/hooks/context-menus/useTextFieldContextMenu';

import { useContextMenu } from './ContextMenu';

// The menu of every text field in the window. The main process knows what the field can do; the web version keeps the browser's own menu.
const TextFieldMenu = (): null => {
  const { showContextMenu } = useContextMenu();
  const { buildContextMenu } = useTextFieldContextMenu();

  useEffect(() => {
    const unsubscribe = ipc.textField.onMenu((state) => showContextMenu(state.x, state.y, 'right-bottom', buildContextMenu(state)));
    return () => unsubscribe();
  }, [showContextMenu, buildContextMenu]);

  return null;
};

TextFieldMenu.displayName = 'TextFieldMenu';

export default TextFieldMenu;

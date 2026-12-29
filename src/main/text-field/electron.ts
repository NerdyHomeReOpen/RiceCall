import { app, clipboard, ipcMain } from 'electron';

import type * as Types from '@/types';

const COMMANDS: readonly Types.TextFieldCommand[] = ['cut', 'copy', 'paste', 'delete', 'selectAll'];

// Electron has no menu for text fields, so the page of the window draws one. Only the App's own page can: a page of another site inside it does not listen.
export function registerTextFieldHandlers(): void {
  app.on('web-contents-created', (_, contents) => {
    contents.on('context-menu', (_, { x, y, isEditable, frame, editFlags }) => {
      if (!isEditable || frame !== contents.mainFrame) return;
      const { canCut, canCopy, canDelete } = editFlags;

      // The names of the formats are enough, and reading the text itself can make macOS ask the user.
      const canPaste = clipboard.availableFormats().some((format) => format.startsWith('text/plain'));

      contents.send('text-field-menu', { x, y, canCut, canCopy, canPaste, canDelete } satisfies Types.TextFieldMenuState);
    });
  });

  ipcMain.on('edit-text', (event, command: Types.TextFieldCommand) => {
    if (COMMANDS.includes(command)) event.sender[command]();
  });
}

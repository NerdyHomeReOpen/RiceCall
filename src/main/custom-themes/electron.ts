import fs from 'fs';
import path from 'path';
import { app, ipcMain } from 'electron';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { broadcast, store } from '@/main/electron';

export function registerCustomThemesHandlers(): void {
  ipcMain.on('get-custom-themes', (event) => {
    const customThemes = store.get('customThemes');
    event.returnValue = Array.from({ length: 7 }, (_, i) => customThemes[i] ?? {});
  });

  ipcMain.on('add-custom-theme', (_, theme: Types.Theme) => {
    const customThemes = store.get('customThemes');
    customThemes.unshift(theme);
    store.set('customThemes', customThemes);

    broadcast(
      'custom-themes',
      Array.from({ length: 7 }, (_, i) => customThemes[i] ?? {}),
    );
  });

  ipcMain.on('delete-custom-theme', (_, index: number) => {
    const customThemes = store.get('customThemes');
    customThemes.splice(index, 1);
    store.set('customThemes', customThemes);

    broadcast(
      'custom-themes',
      Array.from({ length: 7 }, (_, i) => customThemes[i] ?? {}),
    );
  });

  ipcMain.on('get-current-theme', (event) => {
    event.returnValue = store.get('currentTheme');
  });

  ipcMain.on('set-current-theme', (_, theme: Types.Theme) => {
    store.set('currentTheme', theme);
    broadcast('current-theme', theme);
  });

  ipcMain.handle('save-image', async (_, buffer: ArrayBuffer, directory: string, filenamePrefix: string, extension: string): Promise<string | null> => {
    try {
      const userDataPath = app.getPath('userData');
      const directoryPath = path.join(userDataPath, directory);

      if (!fs.existsSync(directoryPath)) {
        fs.mkdirSync(directoryPath, { recursive: true });
      }

      const timestamp = Date.now();
      const fileName = `${filenamePrefix}-${timestamp}.${extension}`;
      const filePath = path.join(directoryPath, fileName);
      fs.writeFileSync(filePath, Buffer.from(buffer));
      return `local-resource://${directory}/${fileName}`;
    } catch (e) {
      const error = e instanceof Error ? e : new Error('Unknown error');
      new Logger('FILE_STORAGE').error(`Electron Storage Error: ${error.message}`);
      return null;
    }
  });
}

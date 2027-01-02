import { app, ipcMain } from 'electron';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { broadcast, store } from '@/main/electron';

import { saveThemeImage } from './images';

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

  ipcMain.handle('save-image', async (_, image: Uint8Array): Promise<string | null> => {
    try {
      return saveThemeImage(app.getPath('userData'), image);
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      new Logger('CUSTOM_THEMES').error(`Saving the image failed: ${errorMessage}`);
      return null;
    }
  });
}

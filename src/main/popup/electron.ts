import { ipcMain } from 'electron';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { broadcast, closeAllPopups, createPopup, getSettings, popups } from '@/main/electron';

import { loadPopupData } from './initial-data-loader';

export function registerPopupHandlers(): void {
  ipcMain.on('open-popup', async (_, type: Types.PopupType, id: string, initialData: Types.PopupOpenData<Types.PopupType>, shouldForce = true) => {
    new Logger('SYSTEM').info(`Opening ${type} Popup(${id})`);

    const popupData = await loadPopupData(type, initialData ?? {}, getSettings()).catch((e: unknown) => {
      new Logger('SYSTEM').error(`Loading ${type} popup data failed: ${e instanceof Error ? e.message : String(e)}`);
      return null;
    });

    if (!popupData) return;
    createPopup(type, id, popupData, shouldForce);
  });

  ipcMain.on('close-popup', (_, id: string) => {
    if (popups[id] && !popups[id].isDestroyed()) {
      popups[id].close();
    }
  });

  ipcMain.on('close-all-popups', () => {
    closeAllPopups();
  });

  ipcMain.on('popup-submit', (_, to: string, data: unknown | null = null) => {
    broadcast(`popup-submit-${to}`, data);
  });
}

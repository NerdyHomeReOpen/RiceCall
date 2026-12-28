import type { BrowserWindow } from 'electron';
import { ipcMain } from 'electron';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { broadcast, closeAllPopups, createPopup, getSettings, popups } from '@/main/electron';

import { receiveDirectMessage, takeDirectMessages } from './direct-message-queue';
import { loadPopupData } from './initial-data-loader';

async function loadData<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupOpenData<T>): Promise<Types.PopupInitialData[T] | null> {
  new Logger('SYSTEM').info(`Opening ${type} Popup(${id})`);

  return await loadPopupData(type, initialData ?? {}, getSettings()).catch((e: unknown) => {
    new Logger('SYSTEM').error(`Loading ${type} popup data failed: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  });
}

// The page of a window that is still loading misses the message, but takes what waits when it starts.
function raiseDirectMessage(id: string): boolean {
  if (!popups[id] || popups[id].isDestroyed()) return false;
  createPopup('directMessage', id, {}, false);
  popups[id].webContents.send('direct-messages-waiting');
  return true;
}

export async function openPopup<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupOpenData<T>, shouldForce = true): Promise<BrowserWindow | null> {
  const popupData = await loadData(type, id, initialData);
  return popupData && (await createPopup(type, id, popupData, shouldForce));
}

export function registerPopupHandlers(): void {
  ipcMain.on('open-popup', (_, type: Types.PopupType, id: string, initialData: Types.PopupOpenData<Types.PopupType>, shouldForce?: boolean) => {
    void openPopup(type, id, initialData, shouldForce);
  });

  ipcMain.on('receive-direct-message', (_, targetId: string, event: Types.DirectMessageEvent) => {
    void receiveDirectMessage(targetId, event, {
      raise: raiseDirectMessage,
      load: (id) => loadData('directMessage', id, { targetId }),
      open: (id, data) => void createPopup('directMessage', id, data, false),
    });
  });

  ipcMain.on('take-direct-messages', (event, id: string) => {
    event.returnValue = takeDirectMessages(id);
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

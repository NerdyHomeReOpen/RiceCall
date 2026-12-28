import type { BrowserWindow, WebContents } from 'electron';
import { ipcMain } from 'electron';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { closeAllPopups, createPopup, getSettings, popups } from '@/main/electron';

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

const answers = new WeakMap<WebContents, (answer: Types.PopupAnswer) => void>();

// Resolves for the window that asked, so no other window hears the answer.
async function askPopup<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupOpenData<T>): Promise<Types.PopupAnswer> {
  const popup = await openPopup(type, id, initialData);
  if (!popup || popup.isDestroyed()) return null;

  return await new Promise((resolve) => {
    answers.set(popup.webContents, resolve);
    popup.once('closed', () => resolve(null));
  });
}

export function registerPopupHandlers(): void {
  ipcMain.on('open-popup', (_, type: Types.PopupType, id: string, initialData: Types.PopupOpenData<Types.PopupType>, shouldForce?: boolean) => {
    void openPopup(type, id, initialData, shouldForce);
  });

  ipcMain.handle('ask-popup', async (_, type: Types.PopupType, id: string, initialData: Types.PopupOpenData<Types.PopupType>) => {
    return await askPopup(type, id, initialData);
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

  // The window itself says which question it answers; its ID may already belong to the window that replaced it.
  ipcMain.on('popup-submit', (event, _id: string, data: unknown | null = null) => {
    answers.get(event.sender)?.({ data });
  });
}

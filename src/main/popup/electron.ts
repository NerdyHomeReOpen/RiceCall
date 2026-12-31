import type { BrowserWindow, WebContents } from 'electron';
import { ipcMain } from 'electron';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { closeAllPopups, createPopup, popups } from '@/main/electron';

import { receiveDirectMessage, takeDirectMessages } from './direct-message-queue';

function isPopupOpen(id: string): boolean {
  return !!popups[id] && !popups[id].isDestroyed();
}

// The page of a window that is still loading misses the message, but takes what waits when it starts.
function raiseDirectMessage(id: string, isOwn: boolean): boolean {
  if (!isPopupOpen(id)) return false;
  if (!isOwn) createPopup('directMessage', id, {}, false);
  popups[id].webContents.send('direct-messages-waiting');
  return true;
}

export async function openPopup<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupInitialData[T], shouldForce = true): Promise<BrowserWindow> {
  new Logger('SYSTEM').info(`Opening ${type} Popup(${id})`);
  return await createPopup(type, id, initialData ?? {}, shouldForce);
}

const answers = new WeakMap<WebContents, (answer: Types.PopupAnswer) => void>();

// Resolves for the window that asked, so no other window hears the answer.
async function askPopup<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupInitialData[T]): Promise<Types.PopupAnswer> {
  const popup = await openPopup(type, id, initialData);
  if (popup.isDestroyed()) return null;

  return await new Promise((resolve) => {
    answers.set(popup.webContents, resolve);
    popup.once('closed', () => resolve(null));
  });
}

export function registerPopupHandlers(): void {
  ipcMain.on('open-popup', (_, type: Types.PopupType, id: string, initialData: Types.PopupInitialData[Types.PopupType], shouldForce?: boolean) => {
    // The user has asked for it, unlike for a window that a message brings up, so the one that is there takes the keyboard.
    if (shouldForce === false && isPopupOpen(id)) {
      if (popups[id].isMinimized()) popups[id].restore();
      popups[id].show();
      return;
    }

    void openPopup(type, id, initialData, shouldForce);
  });

  ipcMain.handle('ask-popup', async (_, type: Types.PopupType, id: string, initialData: Types.PopupInitialData[Types.PopupType]) => {
    return await askPopup(type, id, initialData);
  });

  ipcMain.on('receive-direct-message', (_, targetId: string, event: Types.DirectMessageEvent, options?: Types.DirectMessageOptions) => {
    receiveDirectMessage(
      targetId,
      event,
      {
        raise: raiseDirectMessage,
        open: (id) => void openPopup('directMessage', id, { targetId }, false),
      },
      options,
    );
  });

  ipcMain.on('take-direct-messages', (event, id: string) => {
    event.returnValue = takeDirectMessages(id);
  });

  ipcMain.on('close-popup', (_, id: string) => {
    if (isPopupOpen(id)) popups[id].close();
  });

  ipcMain.on('close-all-popups', () => {
    closeAllPopups();
  });

  // The window itself says which question it answers; its ID may already belong to the window that replaced it.
  ipcMain.on('popup-submit', (event, _id: string, data: unknown | null = null) => {
    answers.get(event.sender)?.({ data });
  });
}

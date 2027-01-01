import type { BrowserWindow, WebContents } from 'electron';
import { ipcMain } from 'electron';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { closeAllPopups, createPopup, popups } from '@/main/electron';

import { receiveDirectMessage, takeDirectMessages } from './direct-message-queue';
import { tellDrawn, waitUntilDrawn } from './drawn';
import { createQuestions } from './questions';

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

const questions = createQuestions<WebContents>();

// Only the window that asked hears the answer.
async function askPopup<T extends Types.PopupType>(asker: WebContents, type: T, id: string, initialData: Types.PopupInitialData[T]): Promise<Types.PopupAnswer> {
  const popup = await openPopup(type, id, initialData);
  if (popup.isDestroyed()) return null;
  const { webContents } = popup;
  const abandon = () => questions.abandon(webContents);
  asker.once('destroyed', abandon);

  popup.once('closed', () => {
    asker.off('destroyed', abandon);
    questions.drop(webContents);
  });

  return await questions.wait(webContents);
}

export function registerPopupHandlers(): void {
  ipcMain.on('open-popup', async (_, type: Types.PopupType, id: string, initialData: Types.PopupInitialData[Types.PopupType], shouldForce?: boolean) => {
    // The user has asked for it, unlike for a window that a message brings up, so the one that is there takes the keyboard.
    if (shouldForce === false && isPopupOpen(id)) {
      const popup = popups[id];
      await waitUntilDrawn(popup);
      if (popup.isDestroyed()) return;
      if (popup.isMinimized()) popup.restore();
      popup.show();
      return;
    }

    void openPopup(type, id, initialData, shouldForce);
  });

  ipcMain.handle('ask-popup', async (event, type: Types.PopupType, id: string, initialData: Types.PopupInitialData[Types.PopupType]) => {
    return await askPopup(event.sender, type, id, initialData);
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

  ipcMain.on('popup-drawn', (event) => {
    tellDrawn(event.sender);
  });

  ipcMain.on('close-popup', (_, id: string) => {
    if (isPopupOpen(id)) popups[id].close();
  });

  ipcMain.on('close-all-popups', () => {
    closeAllPopups();
  });

  // The window itself says which question it answers; its ID may already belong to the window that replaced it.
  ipcMain.handle('popup-submit', async (event, data: unknown = null) => {
    return await questions.answer(event.sender, data);
  });

  ipcMain.handle('reply-to-popup', async (_, replyId: number, isDone: boolean) => {
    return await questions.reply(replyId, isDone);
  });
}

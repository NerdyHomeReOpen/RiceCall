import type { BrowserWindow, WebContents } from 'electron';
import { ipcMain } from 'electron';

import type * as Types from '@/types';

import { toFailureDialog } from '@/utils/failure-message';
import Logger from '@/utils/logger';

import { closeAllPopups, createPopup, getSettings, popupData, popups } from '@/main/electron';

import { receiveDirectMessage, takeDirectMessages } from './direct-message-queue';
import { hasLoader, loadPopupData } from './initial-data-loader';

function isPopupOpen(id: string): boolean {
  return !!popups[id] && !popups[id].isDestroyed();
}

// The page of a window that is still loading misses the message, but takes what waits when it starts.
function raiseDirectMessage(id: string): boolean {
  if (!isPopupOpen(id)) return false;
  createPopup('directMessage', id, {}, false);
  popups[id].webContents.send('direct-messages-waiting');
  return true;
}

async function fillPopup<T extends Types.PopupType>(popup: BrowserWindow, type: T, request: Types.PopupOpenData<T>): Promise<void> {
  const result = await loadPopupData(type, request, getSettings());

  // Closed or replaced in the meantime, so nobody waits for the data or the reason any more.
  if (popup.isDestroyed()) return;

  if (result.ok) {
    popupData.set(popup.webContents, result.data);
    popup.webContents.send('initial-data-ready');
    return;
  }

  const dialog = toFailureDialog(result.error);
  if (dialog) void createPopup('dialogError', 'dialogError', dialog, true);
}

// A popup that has to read its data opens empty and is filled when the data is there.
export async function openPopup<T extends Types.PopupType>(type: T, id: string, request: Types.PopupOpenData<T>, shouldForce = true): Promise<BrowserWindow> {
  new Logger('SYSTEM').info(`Opening ${type} Popup(${id})`);
  if (!hasLoader(type)) return await createPopup(type, id, request ?? {}, shouldForce);
  const isRaised = !shouldForce && isPopupOpen(id);
  const popup = await createPopup(type, id, null, shouldForce);
  if (!isRaised) void fillPopup(popup, type, request);
  return popup;
}

const answers = new WeakMap<WebContents, (answer: Types.PopupAnswer) => void>();

// Resolves for the window that asked, so no other window hears the answer.
async function askPopup<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupOpenData<T>): Promise<Types.PopupAnswer> {
  const popup = await openPopup(type, id, initialData);
  if (popup.isDestroyed()) return null;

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
    receiveDirectMessage(targetId, event, {
      raise: raiseDirectMessage,
      open: (id) => void openPopup('directMessage', id, { targetId }, false),
    });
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

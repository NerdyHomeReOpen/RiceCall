import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { createPopup, getSettings } from '@/main/web';
import { eventEmitter } from '@/main/event';

import { hasWaitingDirectMessages, receiveDirectMessage as _receiveDirectMessage, takeDirectMessages } from './direct-message-queue';
import { loadPopupData } from './initial-data-loader';
import { answerPopup, waitForAnswer } from './web-answers';

export { takeDirectMessages };

async function loadData<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupOpenData<T>): Promise<Types.PopupInitialData[T] | null> {
  new Logger('SYSTEM').info(`Opening ${type} Popup(${id})`);

  return await loadPopupData(type, initialData ?? {}, getSettings()).catch((e: unknown) => {
    new Logger('SYSTEM').error(`Loading ${type} popup data failed: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  });
}

// An open window takes what waits as soon as it hears of it, so what is left has no window.
function raiseDirectMessage(id: string): boolean {
  eventEmitter.emit('direct-messages-waiting');
  if (hasWaitingDirectMessages(id)) return false;
  createPopup('directMessage', id, {}, false);
  return true;
}

export async function openPopup<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupOpenData<T>, shouldForce: boolean = true): Promise<void> {
  const popupData = await loadData(type, id, initialData);
  if (!popupData) return;
  createPopup(type, id, popupData, shouldForce);
}

export async function askPopup<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupOpenData<T>): Promise<Types.PopupAnswer> {
  const popupData = await loadData(type, id, initialData);
  if (!popupData) return null;
  createPopup(type, id, popupData);
  return await waitForAnswer(id);
}

export function receiveDirectMessage(targetId: string, event: Types.DirectMessageEvent): void {
  void _receiveDirectMessage(targetId, event, {
    raise: raiseDirectMessage,
    load: (id) => loadData('directMessage', id, { targetId }),
    open: (id, data) => createPopup('directMessage', id, data, false),
  });
}

export function closePopup(id: string): void {
  eventEmitter.emit('close-popup', id);
}

export function closeAllPopups(): void {
  eventEmitter.emit('close-all-popups');
}

export function popupSubmit(id: string, data: unknown | null = null): void {
  answerPopup(id, { data });
}

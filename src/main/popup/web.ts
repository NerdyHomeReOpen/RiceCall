import type * as Types from '@/types';

import { createPopup, getSettings } from '@/main/web';
import { eventEmitter } from '@/main/event';

import { hasWaitingDirectMessages, receiveDirectMessage as _receiveDirectMessage, takeDirectMessages } from './direct-message-queue';
import { hasLoader, loadPopupData } from './initial-data-loader';
import { answerPopup, waitForAnswer } from './web-answers';

export { takeDirectMessages };

// An open window takes what waits as soon as it hears of it, so what is left has no window yet or an empty one.
function raiseDirectMessage(id: string): boolean {
  eventEmitter.emit('direct-messages-waiting');
  if (hasWaitingDirectMessages(id)) return false;
  createPopup('directMessage', id, {}, false);
  return true;
}

export function openPopup<T extends Types.PopupType>(type: T, id: string, request: Types.PopupOpenData<T>, shouldForce: boolean = true): void {
  if (hasLoader(type)) createPopup(type, id, null, shouldForce, () => loadPopupData(type, request, getSettings()));
  else createPopup(type, id, request ?? {}, shouldForce);
}

export async function askPopup<T extends Types.PopupType>(type: T, id: string, request: Types.PopupOpenData<T>): Promise<Types.PopupAnswer> {
  openPopup(type, id, request);
  return await waitForAnswer(id);
}

export function receiveDirectMessage(targetId: string, event: Types.DirectMessageEvent): void {
  _receiveDirectMessage(targetId, event, {
    raise: raiseDirectMessage,
    open: (id) => openPopup('directMessage', id, { targetId }, false),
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

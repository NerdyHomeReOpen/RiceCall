import type * as Types from '@/types';

import { createPopup } from '@/main/web';
import { eventEmitter } from '@/main/event';

import { hasWaitingDirectMessages, receiveDirectMessage as _receiveDirectMessage, takeDirectMessages } from './direct-message-queue';
import { answerPopup, waitForAnswer } from './web-answers';

export { takeDirectMessages };

// An open window takes what waits as soon as it hears of it, so what is left has no window yet.
function raiseDirectMessage(id: string, isOwn: boolean): boolean {
  eventEmitter.emit('direct-messages-waiting');
  if (hasWaitingDirectMessages(id)) return false;
  if (!isOwn) createPopup('directMessage', id, {}, false);
  return true;
}

export function openPopup<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupInitialData[T], shouldForce: boolean = true): void {
  createPopup(type, id, initialData ?? {}, shouldForce);
}

export async function askPopup<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupInitialData[T]): Promise<Types.PopupAnswer> {
  openPopup(type, id, initialData);
  return await waitForAnswer(id);
}

export function receiveDirectMessage(targetId: string, event: Types.DirectMessageEvent, options?: Types.DirectMessageOptions): void {
  _receiveDirectMessage(
    targetId,
    event,
    {
      raise: raiseDirectMessage,
      open: (id) => openPopup('directMessage', id, { targetId }, false),
    },
    options,
  );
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

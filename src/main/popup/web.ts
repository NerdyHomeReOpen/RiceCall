import type * as Types from '@/types';

import { createPopup } from '@/main/web';
import { eventEmitter } from '@/main/event';

import { hasWaitingDirectMessages, receiveDirectMessage as _receiveDirectMessage, takeDirectMessages } from './direct-message-queue';
import { questions } from './web-answers';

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
  return await questions.wait(id);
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

// Here the popups are part of the page, which shows them itself.
export function tellPopupDrawn(): void {}

export function closePopup(id: string): void {
  eventEmitter.emit('close-popup', id);
}

export function closeAllPopups(): void {
  eventEmitter.emit('close-all-popups');
}

export async function popupSubmit(id: string, data: unknown = null): Promise<boolean> {
  return await questions.answer(id, data);
}

export async function replyToPopup(replyId: number, isDone: boolean): Promise<Types.PopupAnswer> {
  return await questions.reply(replyId, isDone);
}

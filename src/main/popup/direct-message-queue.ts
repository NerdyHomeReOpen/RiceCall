import type * as Types from '@/types';

import { getToken } from '@/api';

import { getDirectMessagePopupId } from '@/utils/direct-message';

type DirectMessageWindows = {
  // Tells the open window that something waits, and brings it forward unless the user has sent it; false without a window.
  raise: (id: string, isOwn: boolean) => boolean;
  open: (id: string) => void;
};

// Direct messages carry no ID, so a repeated one could not be told from a second one with the same text. Each therefore reaches its window on one path only: it waits here, by popup ID, until the window takes it.
const waiting = new Map<string, Types.DirectMessageEvent[]>();

export function receiveDirectMessage(targetId: Types.User['userId'], event: Types.DirectMessageEvent, windows: DirectMessageWindows, { isOwn = false }: Types.DirectMessageOptions = {}): void {
  // The main window may still hand over a message of the user who has just logged out.
  if (!getToken()) return;

  const id = getDirectMessagePopupId(targetId);
  const earlier = waiting.get(id);
  waiting.set(id, [...(earlier ?? []), event]);
  if (windows.raise(id, isOwn)) return;

  if (!isOwn) {
    windows.open(id);
    return;
  }

  // What the user has sent, such as an invitation, opens no window and waits for none.
  if (earlier) waiting.set(id, earlier);
  else waiting.delete(id);
}

export function hasWaitingDirectMessages(id: string): boolean {
  return waiting.has(id);
}

export function takeDirectMessages(id: string): Types.DirectMessageEvent[] {
  const events = waiting.get(id) ?? [];
  waiting.delete(id);
  return events;
}

// Closing a window clears nothing: what still waits then, no page has shown.
export function clearDirectMessages(): void {
  waiting.clear();
}

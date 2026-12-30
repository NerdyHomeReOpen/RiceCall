import type * as Types from '@/types';

import { getToken } from '@/api';

import { getDirectMessagePopupId } from '@/utils/direct-message';

type DirectMessageWindows = {
  // Brings the open window forward and tells it that something waits; false without a window.
  raise: (id: string) => boolean;
  open: (id: string) => void;
};

// Direct messages carry no ID, so a repeated one could not be told from a second one with the same text. Each therefore reaches its window on one path only: it waits here, by popup ID, until the window takes it.
const waiting = new Map<string, Types.DirectMessageEvent[]>();

export function receiveDirectMessage(targetId: Types.User['userId'], event: Types.DirectMessageEvent, windows: DirectMessageWindows): void {
  // The main window may still hand over a message of the user who has just logged out.
  if (!getToken()) return;

  const id = getDirectMessagePopupId(targetId);
  waiting.set(id, [...(waiting.get(id) ?? []), event]);
  if (!windows.raise(id)) windows.open(id);
}

export function hasWaitingDirectMessages(id: string): boolean {
  return waiting.has(id);
}

export function takeDirectMessages(id: string): Types.DirectMessageEvent[] {
  const events = waiting.get(id) ?? [];
  waiting.delete(id);
  return events;
}

// Without an ID, for every window.
export function clearDirectMessages(id?: string): void {
  if (id) waiting.delete(id);
  else waiting.clear();
}

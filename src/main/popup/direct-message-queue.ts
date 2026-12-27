import type * as Types from '@/types';

import { getToken } from '@/api';

import { getDirectMessagePopupId } from '@/utils/direct-message';

type DirectMessageWindows = {
  // Brings the open window forward and tells it that something waits; false without a window.
  raise: (id: string) => boolean;
  // null when the data cannot be read.
  load: (id: string) => Promise<Types.PopupInitialData['directMessage'] | null>;
  open: (id: string, data: Types.PopupInitialData['directMessage']) => void;
};

// Direct messages carry no ID, so a repeated one could not be told from a second one with the same text. Each therefore reaches its window on one path only: it waits here, by popup ID, until the window takes it.
const waiting = new Map<string, Types.DirectMessageEvent[]>();

const loading = new Set<string>();

export async function receiveDirectMessage(targetId: Types.User['userId'], event: Types.DirectMessageEvent, windows: DirectMessageWindows): Promise<void> {
  // The main window may still hand over a message of the user who has just logged out.
  if (!getToken()) return;

  const id = getDirectMessagePopupId(targetId);
  waiting.set(id, [...(waiting.get(id) ?? []), event]);
  if (windows.raise(id) || loading.has(id)) return;
  loading.add(id);
  const data = await windows.load(id);
  loading.delete(id);

  // Nothing waits any more when the user logged out or a window opened by hand was faster. Without data the messages stay for the next window.
  if (data && hasWaitingDirectMessages(id)) windows.open(id, data);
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

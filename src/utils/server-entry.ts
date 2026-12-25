import type { ApiFailure } from '@/shared/http';

import { CONNECT_SERVER_REFUSALS } from '@/configs/socket';

import type * as Types from '@/types';

const ANSWER_TIMEOUT_MS = 15_000;

// Longer than reading the server with every retry, which reports its own failure before this.
const SERVER_DATA_TIMEOUT_MS = 70_000;

export const CONNECT_SERVER_FAILURE: ApiFailure = { status: 0, message: 'message:connect-server-failed' };

type Listen<T extends keyof Types.ServerToClientEvents> = (callback: (...args: Parameters<Types.ServerToClientEvents[T]>) => void) => () => void;
type Entry = { serverId: string; timer?: NodeJS.Timeout };

export type ServerEntryActions = {
  connect: (serverId: string) => void;
  getCurrentServerId: () => string;
  onUserUpdate: Listen<'userUpdate'>;
  onOpenPopup: Listen<'openPopup'>;
  onFailure: (callback: (failure: ApiFailure) => void) => () => void;
  onEnd: (failure: ApiFailure | null) => void;
};

export type ServerEntryTracker = {
  enter: (serverId: string) => void;
  end: (serverId: string, failure?: ApiFailure) => void;
  close: () => void;
  stop: () => void;
};

// connectServer has no ACK: Main Service answers with ordinary events, and a refusal does not name the server.
// Refusals are therefore matched to the oldest unanswered entry, which keeps the answer to a closed one away from the entry that followed it.
export function startServerEntryTracker(actions: ServerEntryActions): ServerEntryTracker {
  let unanswered: Entry[] = [];
  let current: Entry | null = null;

  const answer = (entry: Entry): void => {
    clearTimeout(entry.timer);
    unanswered = unanswered.filter((other) => other !== entry);
  };

  const endEntry = (entry: Entry, failure: ApiFailure | null = null): void => {
    answer(entry);
    if (entry !== current) return;
    current = null;
    actions.onEnd(failure);
  };

  const refuse = (message: string = ''): void => {
    if (unanswered.length && CONNECT_SERVER_REFUSALS.includes(message)) endEntry(unanswered[0]);
  };

  const accept = (serverId: string): void => {
    const entry = unanswered.find((other) => other.serverId === serverId);
    if (!entry) return;
    if (actions.getCurrentServerId() === serverId) return endEntry(entry);
    answer(entry);
    if (entry === current) entry.timer = setTimeout(() => endEntry(entry, CONNECT_SERVER_FAILURE), SERVER_DATA_TIMEOUT_MS);
  };

  const unsubscribes = [
    actions.onUserUpdate((...args) => args.forEach(({ update }) => update.currentServerId && accept(update.currentServerId))),
    actions.onOpenPopup((...popups) => {
      popups.forEach((popup) => {
        if (popup.type !== 'applyMember') return refuse(popup.initialData.message);
        const entry = unanswered.find((other) => other.serverId === popup.initialData.serverId);
        if (entry) endEntry(entry);
      });
    }),
    actions.onFailure((failure) => refuse(failure.message)),
  ];

  return {
    enter: (serverId) => {
      const entry: Entry = { serverId };
      entry.timer = setTimeout(() => endEntry(entry, CONNECT_SERVER_FAILURE), ANSWER_TIMEOUT_MS);
      unanswered.push(entry);
      current = entry;
      actions.connect(serverId);
    },
    end: (serverId, failure) => {
      if (current?.serverId === serverId) endEntry(current, failure);
    },
    close: () => {
      current = null;
    },
    stop: () => {
      unsubscribes.forEach((unsubscribe) => unsubscribe());
      unanswered.forEach((entry) => clearTimeout(entry.timer));
      clearTimeout(current?.timer);
    },
  };
}

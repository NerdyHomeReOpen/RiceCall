import { noResponseFailure } from '@/shared/api-error';
import type { ApiFailure } from '@/shared/http';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

const ANSWER_LIMIT_MS = 10_000;

// Each of them stands for itself, and what was written during a break is still meant to be read after it.
const CHAT_EVENTS = ['sendChannelMessage', 'sendDirectMessage'];

// Settings: several changes of them can go together, unlike a preset, which describes something new.
const VALUE_FIELDS = ['update', 'mute'];

const CONTENT_FIELDS = [...VALUE_FIELDS, 'preset'];

type Entry = Record<string, unknown>;
type Payload = Entry | Entry[];
type Answer = Types.ACK<unknown>;

// The part of a Socket.IO client that the outbox uses.
export type Connection = {
  connected: boolean;
  emit: (event: string, payload: unknown, answer: (ack: Answer) => void) => unknown;
  once: (event: 'connect' | 'disconnect', listener: () => void) => unknown;
  off: (event: 'connect' | 'disconnect', listener: () => void) => unknown;
};

type Step = { payload: Payload; answer: Promise<Answer> };
type Action = Step & { next: Step | null };

export type OutboxActions = {
  getSocket: () => Connection | null;
  onRefused: (failure: ApiFailure) => void;
};

export type Outbox = {
  send: (event: string, payload: Payload) => Promise<Answer>;
  clear: () => void;
};

const getEntries = (payload: Payload): Entry[] => [payload].flat();
const noAnswer = (e: Error): Answer => ({ ok: false, error: noResponseFailure(e) });

// What is beside the text was uploaded for this moment, so the user is told at once that nothing was sent.
const hasAttachments = (payload: Payload): boolean => getEntries(payload).some(({ preset }) => (preset as { attachmentIds: string[] }).attachmentIds.length > 0);

// Whom or what an action is about: everything it carries but the content.
function getKey(event: string, payload: Payload): string {
  const targets = getEntries(payload).map((entry) =>
    Object.entries(entry)
      .filter(([field]) => !CONTENT_FIELDS.includes(field))
      .sort(),
  );

  return JSON.stringify([event, targets]);
}

const hasValues = (payload: Payload): boolean => getEntries(payload).some((entry) => VALUE_FIELDS.some((field) => field in entry));

function mergeEntry(older: Entry, newer: Entry): Entry {
  const merged = { ...newer };
  for (const field of VALUE_FIELDS) if (field in newer) merged[field] = { ...(older[field] as Entry), ...(newer[field] as Entry) };
  return merged;
}

// Both are about the same targets in the same order.
function mergePayload(older: Payload, newer: Payload): Payload {
  if (!Array.isArray(newer)) return mergeEntry(older as Entry, newer);
  return newer.map((entry, index) => mergeEntry((older as Entry[])[index], entry));
}

// Sends the actions of the user, and waits for the answer to each. Until it is there, the same action for the same target is not sent again.
export function createOutbox({ getSocket, onRefused }: OutboxActions): Outbox {
  const pending = new Map<string, Action>();

  // The last chat message to each place, until it is answered.
  const chats = new Map<string, Promise<Answer>>();

  // What gives up each chat message that waits for the connection.
  const waiting = new Set<() => void>();

  let login = 0;

  async function deliver(event: string, payload: Payload, isKept = false): Promise<Answer> {
    const socket = getSocket();
    if (!socket || (!socket.connected && !isKept)) return noAnswer(new Error('Socket is not connected'));

    const answer = await new Promise<Answer>((resolve) => {
      const emit = (): void => {
        new Logger('SOCKET').info(`Socket emitting ${event}`);

        const end = (result: Answer): void => {
          clearTimeout(timer);
          socket.off('disconnect', handleDisconnect);
          resolve(result);
        };

        const handleDisconnect = () => end(noAnswer(new Error('Socket disconnected')));
        const timer = setTimeout(() => end(noAnswer(new DOMException('No answer', 'TimeoutError'))), ANSWER_LIMIT_MS);
        socket.once('disconnect', handleDisconnect);
        socket.emit(event, payload, end);
      };

      if (socket.connected) return emit();

      const giveUp = () => {
        socket.off('connect', start);
        resolve(noAnswer(new Error('Logged out')));
      };

      const start = () => {
        waiting.delete(giveUp);
        emit();
      };

      waiting.add(giveUp);
      socket.once('connect', start);
    });

    if (!answer.ok) {
      new Logger('SOCKET').warn(`Socket emit ${event} failed: ${answer.error.message} [${answer.error.status}]`);

      // Without an answer nobody knows whether it was done, so the user is not told that it was refused.
      if (answer.error.status !== 0) onRefused(answer.error);
    }

    return answer;
  }

  // Main Service works on what arrives together at the same time, so each message waits for the answer to the one before it.
  function sendChat(key: string, event: string, payload: Payload): Promise<Answer> {
    const ownLogin = login;
    const previous = chats.get(key);
    const isKept = !hasAttachments(payload);
    const deliverNext = async () => (login === ownLogin ? await deliver(event, payload, isKept) : noAnswer(new Error('Logged out')));
    const answer = previous ? previous.then(deliverNext) : deliver(event, payload, isKept);
    chats.set(key, answer);

    void answer.then(() => {
      if (chats.get(key) === answer) chats.delete(key);
    });

    return answer;
  }

  function begin(key: string, event: string, payload: Payload): Promise<Answer> {
    const action: Action = {
      payload,
      next: null,
      answer: deliver(event, payload).finally(() => {
        if (!action.next) pending.delete(key);
      }),
    };

    pending.set(key, action);
    return action.answer;
  }

  return {
    send: (event, payload) => {
      const key = getKey(event, payload);
      if (CHAT_EVENTS.includes(event)) return sendChat(key, event, payload);
      const action = pending.get(key);
      if (!action) return begin(key, event, payload);
      const isRepeated = !action.next && JSON.stringify(action.payload) === JSON.stringify(payload);
      if (!hasValues(payload) || isRepeated) return action.answer;

      if (action.next) {
        action.next.payload = mergePayload(action.next.payload, payload);
      } else {
        const next: Step = { payload, answer: action.answer.then(() => begin(key, event, next.payload)) };
        action.next = next;
      }

      return action.next.answer;
    },
    // The user has logged out: what is kept must not go out for whoever logs in next.
    clear: () => {
      login++;
      chats.clear();
      const givenUp = [...waiting];
      waiting.clear();
      givenUp.forEach((giveUp) => giveUp());
    },
  };
}

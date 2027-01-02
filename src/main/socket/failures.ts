import { CENTRAL_FAILURES, MAX_RETRIES, SESSION_FAILURES, isApiFailure, isFailureIn, noResponseFailure, retryDelayMs, shouldRetry } from '@/shared/api-error';
import type { HttpMethod } from '@/shared/api-error';
import type { ApiFailure, ApiResult } from '@/shared/http';

import { emitApiFailure } from '@/api/failure-events';

import { NO_LOG_EMIT_EVENTS, PLAIN_REFUSALS, RECONNECT_DELAY_MAX_MS, RECONNECT_DELAY_MS } from '@/configs/socket';

import type * as Types from '@/types';

import { toFailureDialog } from '@/utils/failure-message';
import type { FailureDialog } from '@/utils/failure-message';
import Logger from '@/utils/logger';

// The part of a Socket.IO client that an acknowledged emit uses.
export type AckSocket = {
  connected: boolean;
  timeout: (ms: number) => { emit: (event: string, payload: unknown, callback: (e: Error | null, ack: never) => void) => unknown };
};

export type ConnectErrorActions = {
  renewToken: () => Promise<ApiResult<null>>;
  reconnect: () => void;
  reconnectLater: () => void;
  openError: (dialog: FailureDialog) => void;
};

export type RefusalActions = {
  openError: (dialog: FailureDialog) => void;
  openAlert: (dialog: FailureDialog) => void;
};

function openFailure(failure: ApiFailure, openError: (dialog: FailureDialog) => void): void {
  const dialog = toFailureDialog(failure);
  if (dialog) openError(dialog);
}

async function emitOnce<T>(getSocket: () => AckSocket | null, event: string, payload: unknown, timeoutMs: number): Promise<Types.ACK<T>> {
  const socket = getSocket();
  if (!socket?.connected) return { ok: false, error: noResponseFailure(new Error('Socket is not connected')) };

  try {
    return await new Promise<Types.ACK<T>>((resolve, reject) => {
      // Socket.IO reports a missing ACK as a plain Error; as a TimeoutError it becomes message:request-timeout.
      socket.timeout(timeoutMs).emit(event, payload, (e: Error | null, ack: Types.ACK<T>) => {
        if (e) reject(new DOMException(e.message, 'TimeoutError'));
        else resolve(ack);
      });
    });
  } catch (e) {
    return { ok: false, error: noResponseFailure(e) };
  }
}

// A send that never got an answer resolves to a failed ACK, so callers read every outcome the same way.
// Retries follow the HTTP rules: a lost write may already have been applied, so writes are resent only on an explicit 503.
// Only the final failure is announced.
export async function emitWithRetry<T>(
  getSocket: () => AckSocket | null,
  event: string,
  payload: unknown,
  method: HttpMethod,
  { timeoutMs = 5000 }: { timeoutMs?: number } = {},
): Promise<Types.ACK<T>> {
  const isLogged = !NO_LOG_EMIT_EVENTS.some((name) => name === event);
  if (isLogged) new Logger('SOCKET').info(`Socket emitting ${event}`);

  for (let attempt = 0; ; attempt++) {
    const ack = await emitOnce<T>(getSocket, event, payload, timeoutMs);

    if (ack.ok) {
      if (isLogged) new Logger('SOCKET').info(`Socket acknowledged ${event}`);
      return ack;
    }

    if (attempt >= MAX_RETRIES || !shouldRetry(ack.error, method)) {
      if (isLogged) new Logger('SOCKET').error(`Socket emit ${event} failed: ${ack.error.message}`);
      emitApiFailure(ack.error);
      return ack;
    }

    new Logger('SOCKET').warn(`Retrying(#${attempt}) socket.emit ${event}: ${ack.error.message}`);
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs(attempt)));
  }
}

// Main Service puts the ApiFailure on error.data when it refuses a handshake; any other connect error never reached it.
export function toHandshakeFailure(e: unknown): ApiFailure {
  const data = typeof e === 'object' && e !== null ? (e as { data?: unknown }).data : undefined;
  return isApiFailure(data) ? data : noResponseFailure(e);
}

// Socket.IO does not reconnect after Main Service refuses the handshake, so a session failure reconnects only with a renewed token.
export function handleConnectError(e: unknown, actions: ConnectErrorActions): ApiFailure {
  const failure = toHandshakeFailure(e);
  new Logger('SOCKET').error(`Socket connect failed: ${failure.message} [${failure.status}]`);

  if (isFailureIn(failure, SESSION_FAILURES)) {
    void actions.renewToken().then((result) => {
      if (result.ok) return actions.reconnect();
      emitApiFailure(result.error);

      // Socket.IO does not retry a refusal, so a renewal lost to the network is retried later; a central failure ends the session instead.
      if (!isFailureIn(result.error, CENTRAL_FAILURES)) setTimeout(actions.reconnect, RECONNECT_DELAY_MAX_MS);
    });
  } else {
    emitApiFailure(failure);

    // Main Service could not check the connection, which says nothing about the user. A lost connection is retried by Socket.IO itself; any other refusal is final, so the user is told.
    if (failure.status >= 500) actions.reconnectLater();
    else if (failure.status !== 0) openFailure(failure, actions.openError);
  }

  return failure;
}

// Waits longer after every attempt, as Socket.IO does for a lost connection, and never the same time for all Apps that were refused together.
export function createReconnectTimer(reconnect: () => void): { start: () => void; reset: () => void } {
  let attempt = 0;

  return {
    start: () => {
      const spread = 1 + Math.random() / 2;
      setTimeout(reconnect, Math.min(RECONNECT_DELAY_MS * 2 ** attempt++, RECONNECT_DELAY_MAX_MS / 1.5) * spread);
    },
    reset: () => void (attempt = 0),
  };
}

// The refused socket may have been closed by logout or replaced by a login since, and connect() would reopen it.
export function reconnectUnlessReplaced<S extends { connect: () => unknown }>(getSocket: () => S | null, refused: S): void {
  if (getSocket() === refused) refused.connect();
}

// Explains why an action of the user was refused, once for all windows that wait for its answer.
export function showRefusal(failure: ApiFailure, { openError, openAlert }: RefusalActions): void {
  emitApiFailure(failure);
  openFailure(failure, isFailureIn(failure, PLAIN_REFUSALS) ? openAlert : openError);
}

// The error event reports what no action of the user has caused; those are answered.
export function handleSocketError(payload: unknown, openError: (dialog: FailureDialog) => void): void {
  if (!isApiFailure(payload)) {
    new Logger('SOCKET').error('Socket error event dropped: the payload is not an ApiFailure');
    return;
  }

  emitApiFailure(payload);
  openFailure(payload, openError);
}

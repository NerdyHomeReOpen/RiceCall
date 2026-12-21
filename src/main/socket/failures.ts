import { MAX_RETRIES, SESSION_FAILURES, isApiFailure, isFailureIn, noResponseFailure, retryDelayMs, shouldRetry } from '@/shared/api-error';
import type { HttpMethod } from '@/shared/api-error';
import type { ApiFailure } from '@/shared/http';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

// The part of a Socket.IO client that an acknowledged emit uses.
export type AckSocket = {
  connected: boolean;
  timeout: (ms: number) => { emit: (event: string, payload: unknown, callback: (e: Error | null, ack: never) => void) => unknown };
};

export type ConnectErrorActions = {
  renewToken: () => Promise<boolean>;
  reconnect: () => void;
  broadcast: (event: 'connect_error', failure: ApiFailure) => void;
};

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
export async function emitWithRetry<T>(
  getSocket: () => AckSocket | null,
  event: string,
  payload: unknown,
  method: HttpMethod,
  { timeoutMs = 5000 }: { timeoutMs?: number } = {},
): Promise<Types.ACK<T>> {
  for (let attempt = 0; ; attempt++) {
    const ack = await emitOnce<T>(getSocket, event, payload, timeoutMs);
    if (ack.ok || attempt >= MAX_RETRIES || !shouldRetry(ack.error, method)) return ack;
    new Logger('SOCKET').warn(`Retrying(#${attempt}) socket.emit ${event}: ${ack.error.message}`);
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs(attempt)));
  }
}

// Main Service puts the ApiFailure on error.data when it refuses a handshake; any other connect error never reached it.
export function toHandshakeFailure(e: unknown): ApiFailure {
  const data = typeof e === 'object' && e !== null ? (e as { data?: unknown }).data : undefined;
  return isApiFailure(data) ? data : noResponseFailure(e);
}

// Socket.IO does not reconnect after Main Service refuses the handshake, so a session failure retries only with a renewed token;
// renewal logs out by itself when the token is rejected and hands a version or account refusal to the table before throwing it,
// and every other failure goes to the screens.
export function handleConnectError(e: unknown, actions: ConnectErrorActions): ApiFailure {
  const failure = toHandshakeFailure(e);
  new Logger('SOCKET').error(`Socket connect error: ${failure.message} [${failure.status}]`);

  if (isFailureIn(failure, SESSION_FAILURES)) {
    void actions.renewToken().then(
      (isRenewed) => {
        if (isRenewed) actions.reconnect();
      },
      (renewalError: unknown) => new Logger('SOCKET').error(`Token renewal refused: ${renewalError instanceof Error ? renewalError.message : String(renewalError)}`),
    );
  } else {
    actions.broadcast('connect_error', failure);
  }

  return failure;
}

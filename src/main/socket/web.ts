import type { Socket } from 'socket.io-client';
import { io } from 'socket.io-client';

import { setToken, isInvalidTokenError, renewRejectedToken } from '@/api';

import type * as Types from '@/types';

import Logger from '@/utils/logger';
import { Env } from '@/utils/env';

import { NO_LOG_ON_EVENTS, SEND_EVENTS } from '@/configs/socket';

import { eventEmitter } from '@/main/event';
import { store } from '@/main/web';

export let socket: Socket | null = null;
export let seq: number = 0;
export let interval: NodeJS.Timeout | null = null;

async function emitWithRetry<T>(event: string, payload: unknown, retries = 10): Promise<Types.ACK<T>> {
  for (let i = 0; i <= retries; i++) {
    if (!socket?.connected) throw new Error('Socket is not connected');

    try {
      return await new Promise<Types.ACK<T>>((resolve, reject) => {
        socket?.timeout(5000).emit(event, payload, (e: unknown, ack: Types.ACK<T>) => {
          if (e) reject(e);
          else resolve(ack);
        });
      });
    } catch (e) {
      if (i === retries) throw e;
      new Logger('SOCKET').warn(`Retrying(#${i}) socket.emit ${event}`);
    }
  }

  throw new Error('Failed to emit event with retry');
}

function sendHeartbeat() {
  const start = Date.now();

  socket?.timeout(5000).emit('heartbeat', { seq: ++seq }, (e: unknown, ack: { seq: number; t: number }) => {
    if (e) {
      new Logger('SOCKET').warn(`Heartbeat ${seq} timeout`);
    } else {
      const latency = Date.now() - start;
      new Logger('SOCKET').info(`ACK for #${ack.seq} in ${latency} ms`);
      eventEmitter.emit('heartbeat', { seq: ack.seq, latency });
    }
  });
}

export function connectSocket(token: string): void {
  if (!token) return;
  if (socket) disconnectSocket();
  seq = 0;

  socket = io(Env.get().MAIN_SERVICE_WS_URL, {
    transports: ['websocket'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 20000,
    timeout: 10000,
    autoConnect: false,
    query: { token: token },
  });

  SEND_EVENTS.forEach((event) => {
    socket?.on(event, (...args: unknown[]) => {
      if (!NO_LOG_ON_EVENTS.includes(event)) new Logger('SOCKET').info(`Socket received ${event}`);
      eventEmitter.emit(event, ...args);
    });
  });

  socket.on('tokenUpdate', ({ token: newToken }: { token: string }) => {
    setSocketToken(newToken);
    store.set('token', newToken);
    setToken(newToken);
    new Logger('SOCKET').info('Token refreshed');
  });

  socket.on('connect', () => {
    sendHeartbeat();
    if (interval) clearInterval(interval);
    interval = setInterval(sendHeartbeat, 30000);
    new Logger('SOCKET').info(`Socket connected`);
    eventEmitter.emit('connect', null);
  });

  socket.on('disconnect', (reason) => {
    if (interval) clearInterval(interval);
    new Logger('SOCKET').info(`Socket disconnected, reason: ${reason}`);
    eventEmitter.emit('disconnect', reason);
  });

  socket.on('connect_error', (e: unknown) => {
    const error = e instanceof Error ? e : new Error(String(e));
    new Logger('SOCKET').error(`Socket connect error: ${error.message}`);
    eventEmitter.emit('connect_error', e);

    // Socket.IO does not reconnect after Main Service refuses the handshake, so it retries only with a renewed token.
    if (isInvalidTokenError(error)) {
      void renewRejectedToken().then((isRenewed) => {
        if (isRenewed) socket?.connect();
      });
    }
  });

  socket.on('reconnect', (attemptNumber) => {
    new Logger('SOCKET').info(`Socket reconnected, attempt number: ${attemptNumber}`);
    eventEmitter.emit('reconnect', attemptNumber);
  });

  socket.on('reconnect_error', (e: unknown) => {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('SOCKET').error(`Socket reconnect error: ${errorMessage}`);
    eventEmitter.emit('reconnect_error', e);
  });

  socket.connect();
}

// Reconnects use the query of the first connection, so a renewed token must replace it.
export function setSocketToken(token: string): void {
  if (socket) socket.io.opts.query = { token };
}

export function disconnectSocket(): void {
  if (!socket) return;
  socket.emit('disconnectUser');
  socket.disconnect();
  socket = null;
}

export async function socketEmit<T extends keyof Types.ClientToServerEventsWithAck>(
  event: T,
  payload: Parameters<Types.ClientToServerEventsWithAck[T]>[0],
): Promise<Types.ACK<ReturnType<Types.ClientToServerEventsWithAck[T]>>> {
  new Logger('SOCKET').info(`Socket emitting ${event}`);

  return new Promise<Types.ACK<ReturnType<Types.ClientToServerEventsWithAck[T]>>>((resolve) => {
    emitWithRetry<ReturnType<Types.ClientToServerEventsWithAck[T]>>(event, payload)
      .then((ack) => {
        new Logger('SOCKET').info(`Socket acknowledged ${event}`);
        resolve(ack);
      })
      .catch((e: unknown) => {
        const errorMessage = e instanceof Error ? e.message : String(e);
        new Logger('SOCKET').error(`Socket emit ${event} failed: ${errorMessage}`);
        resolve({ ok: false, error: errorMessage });
      });
  });
}

export function socketSend(event: string, ...args: unknown[]): void {
  new Logger('SOCKET').info(`Socket emitting ${event}`);
  socket?.emit(event, ...args);
}

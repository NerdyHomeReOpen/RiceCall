import { ipcMain } from 'electron';
import type { Socket } from 'socket.io-client';
import { io } from 'socket.io-client';

import { setToken, renewRejectedToken } from '@/api';

import Logger from '@/utils/logger';
import { Env } from '@/utils/env';

import { NO_LOG_ON_EVENTS, ON_EVENTS, SEND_EVENTS, EMIT_EVENTS, EMIT_EVENT_METHODS } from '@/configs/socket';

import { broadcast, store } from '@/main/electron';

import { emitWithRetry, handleConnectError } from './failures';
import { handshakeQuery } from './handshake';

export let socket: Socket | null = null;
export let seq: number = 0;
export let interval: NodeJS.Timeout | null = null;

function sendHeartbeat() {
  const start = Date.now();

  socket?.timeout(5000).emit('heartbeat', { seq: ++seq }, (e: unknown, ack: { seq: number; t: number }) => {
    if (e) {
      new Logger('SOCKET').warn(`Heartbeat ${seq} timeout`);
    } else {
      const latency = Date.now() - start;
      new Logger('SOCKET').info(`ACK for #${ack.seq} in ${latency} ms`);
      broadcast('heartbeat', { seq: ack.seq, latency });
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
    query: handshakeQuery(token),
  });

  SEND_EVENTS.forEach((event) => {
    socket!.on(event, (...args: unknown[]) => {
      if (!NO_LOG_ON_EVENTS.includes(event)) new Logger('SOCKET').info(`Socket received ${event}`);
      broadcast(event, ...args);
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
    broadcast('connect', null);
  });

  socket.on('disconnect', (reason) => {
    if (interval) clearInterval(interval);
    new Logger('SOCKET').info(`Socket disconnected, reason: ${reason}`);
    broadcast('disconnect', reason);
  });

  socket.on('connect_error', (e: unknown) => {
    handleConnectError(e, {
      renewToken: renewRejectedToken,
      reconnect: () => socket?.connect(),
      broadcast: (event, failure) => broadcast(event, failure),
    });
  });

  socket.on('reconnect', (attemptNumber) => {
    new Logger('SOCKET').info(`Socket reconnected, attempt number: ${attemptNumber}`);
    broadcast('reconnect', attemptNumber);
  });

  socket.on('reconnect_error', (e: unknown) => {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('SOCKET').error(`Socket reconnect error: ${errorMessage}`);
    broadcast('reconnect_error', e);
  });

  socket.connect();
}

// Reconnects use the query of the first connection, so a renewed token must replace it.
export function setSocketToken(token: string): void {
  if (socket) socket.io.opts.query = handshakeQuery(token);
}

export function disconnectSocket(): void {
  if (!socket) return;
  socket.emit('disconnectUser');
  socket.disconnect();
  socket = null;
}

export function registerSocketHandlers(): void {
  EMIT_EVENTS.forEach((event) => {
    ipcMain.handle(event, (_, payload) => {
      new Logger('SOCKET').info(`Socket emitting ${event}`);

      return emitWithRetry(() => socket, event, payload, EMIT_EVENT_METHODS[event]).then((ack) => {
        if (ack.ok) new Logger('SOCKET').info(`Socket acknowledged ${event}`);
        else new Logger('SOCKET').error(`Socket emit ${event} failed: ${ack.error.message}`);

        return ack;
      });
    });
  });

  ON_EVENTS.forEach((event) => {
    ipcMain.on(event, (_, ...args) => {
      new Logger('SOCKET').info(`Socket emitting ${event}`);
      socket?.emit(event, ...args);
    });
  });
}

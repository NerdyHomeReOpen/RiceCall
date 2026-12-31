import type { Socket } from 'socket.io-client';
import { io } from 'socket.io-client';

import type { ApiResult } from '@/shared/http';

import { setToken, getToken, renewRejectedToken } from '@/api';

import type * as Types from '@/types';

import type { FailureDialog } from '@/utils/failure-message';
import Logger from '@/utils/logger';
import { Env } from '@/utils/env';

import { EMIT_EVENT_METHODS, NO_LOG_ON_EVENTS, RECONNECT_DELAY_MAX_MS, RECONNECT_DELAY_MS, SEND_EVENTS } from '@/configs/socket';

import { eventEmitter } from '@/main/event';
import { loginToken } from '@/main/auth/web';
import { createPopup } from '@/main/web';

import { createReconnectTimer, emitWithRetry, handleConnectError, handleSocketError, reconnectUnlessReplaced, showRefusal } from './failures';
import { giveHandshake } from './handshake';
import { createNetworkRetry } from './network-retry';
import { createOutbox } from './outbox';

const openError = (dialog: FailureDialog): void => void createPopup('dialogError', 'dialogError', dialog, true);
const openAlert = (dialog: FailureDialog): void => void createPopup('dialogAlert', 'alert', dialog, true);

export let socket: Socket | null = null;
export let seq: number = 0;
export let interval: NodeJS.Timeout | null = null;
let isReceiving = false;

const retryAfterBreak = createNetworkRetry();
const outbox = createOutbox({ getSocket: () => socket, onRefused: (failure) => showRefusal(failure, { openError, openAlert }) });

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

export function connectSocket(): void {
  if (!getToken()) return;
  if (socket) disconnectSocket();
  seq = 0;

  socket = io(Env.get().MAIN_SERVICE_WS_URL, {
    transports: ['websocket'],
    reconnection: true,
    reconnectionDelay: RECONNECT_DELAY_MS,
    reconnectionDelayMax: RECONNECT_DELAY_MAX_MS,
    timeout: 10000,
    autoConnect: false,
    auth: giveHandshake,
  });

  const current = socket;
  const reconnect = () => reconnectUnlessReplaced(() => socket, current);
  const reconnectTimer = createReconnectTimer(reconnect);

  SEND_EVENTS.forEach((event) => {
    socket?.on(event, (...args: unknown[]) => {
      if (!NO_LOG_ON_EVENTS.includes(event)) new Logger('SOCKET').info(`Socket received ${event}`);
      eventEmitter.emit(event, ...args);
    });
  });

  socket.on('tokenUpdate', ({ token: newToken }: { token: string }) => {
    loginToken.renew(newToken);
    setToken(newToken);
    new Logger('SOCKET').info('Token refreshed');
  });

  socket.on('connect', () => {
    reconnectTimer.reset();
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
    handleConnectError(e, {
      renewToken: renewRejectedToken,
      reconnect,
      reconnectLater: reconnectTimer.start,
      openError,
    });
  });

  socket.on('error', (payload: unknown) => handleSocketError(payload, openError));

  // The Manager emits these two, not the socket.
  socket.io.on('reconnect', (attemptNumber) => {
    new Logger('SOCKET').info(`Socket reconnected, attempt number: ${attemptNumber}`);
    eventEmitter.emit('reconnect', attemptNumber);
  });

  socket.io.on('reconnect_error', (e: unknown) => {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('SOCKET').error(`Socket reconnect error: ${errorMessage}`);
    eventEmitter.emit('reconnect_error', e);
  });

  if (isReceiving) socket.connect();
}

export function disconnectSocket(): void {
  if (!socket) return;
  socket.emit('disconnectUser');
  socket.disconnect();
  socket = null;
  outbox.clear();
}

export async function socketEmit<T extends keyof Types.SocketRequests>(event: T, payload: Parameters<Types.SocketRequests[T]>[0]): Promise<ApiResult<ReturnType<Types.SocketRequests[T]>>> {
  return await emitWithRetry<ReturnType<Types.SocketRequests[T]>>(() => socket, event, payload, EMIT_EVENT_METHODS[event]);
}

export function retrySocket(): void {
  retryAfterBreak(socket);
}

// The page listens now, and lets the connection begin that a login before it has prepared. A reloaded page starts with modules of its own.
export function startReceivingSocketEvents(): void {
  if (isReceiving) return;
  isReceiving = true;
  socket?.connect();
}

export async function socketSend<T extends keyof Types.SocketActions>(event: T, payload: Parameters<Types.SocketActions[T]>[0]): Promise<ApiResult<ReturnType<Types.SocketActions[T]>>> {
  return (await outbox.send(event, payload)) as ApiResult<ReturnType<Types.SocketActions[T]>>;
}

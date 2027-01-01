import { ipcMain } from 'electron';
import type { Socket } from 'socket.io-client';
import { io } from 'socket.io-client';

import { setToken, getToken, renewRejectedToken } from '@/api';

import type { FailureDialog } from '@/utils/failure-message';
import Logger from '@/utils/logger';
import { Env } from '@/utils/env';

import { NO_LOG_ON_EVENTS, ON_EVENTS, RECONNECT_DELAY_MAX_MS, RECONNECT_DELAY_MS, SEND_EVENTS, EMIT_EVENTS, EMIT_EVENT_METHODS } from '@/configs/socket';

import { loginToken } from '@/main/auth/electron';
import { broadcast, createPopup } from '@/main/electron';

import { createAddressWatch } from './address-watch';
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
const addressWatch = createAddressWatch(() => retryAfterBreak(socket));
const outbox = createOutbox({ getSocket: () => socket, onRefused: (failure) => showRefusal(failure, { openError, openAlert }) });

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
    socket!.on(event, (...args: unknown[]) => {
      if (!NO_LOG_ON_EVENTS.includes(event)) new Logger('SOCKET').info(`Socket received ${event}`);
      broadcast(event, ...args);
    });
  });

  socket.on('tokenUpdate', ({ token: newToken }: { token: string }) => {
    loginToken.renew(newToken);
    setToken(newToken);
    new Logger('SOCKET').info('Token refreshed');
  });

  socket.on('connect', () => {
    addressWatch.stop();
    reconnectTimer.reset();
    sendHeartbeat();
    if (interval) clearInterval(interval);
    interval = setInterval(sendHeartbeat, 30000);
    new Logger('SOCKET').info(`Socket connected`);
    broadcast('connect', null);
  });

  socket.on('disconnect', (reason) => {
    if (interval) clearInterval(interval);
    new Logger('SOCKET').info(`Socket disconnected, reason: ${reason}`);

    // Whoever has logged in elsewhere or has left must not be connected again by a new address.
    if (current.active) addressWatch.start();

    broadcast('disconnect', reason);
  });

  socket.on('connect_error', (e: unknown) => {
    // Main Service has refused the connection, which a new address does not change.
    if (!current.active) addressWatch.stop();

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
    broadcast('reconnect', attemptNumber);
  });

  socket.io.on('reconnect_error', (e: unknown) => {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('SOCKET').error(`Socket reconnect error: ${errorMessage}`);
    broadcast('reconnect_error', e);
  });

  if (isReceiving) socket.connect();
}

// The page of the main window listens now. The first page lets the connection begin that a login before it has prepared.
function startReceiving(): void {
  if (!isReceiving) {
    isReceiving = true;
    socket?.connect();
    return;
  }

  // The page was reloaded. Closed without a goodbye, the user keeps the channel and the place in the mic queue, and Socket.IO connects again by itself.
  if (socket?.connected) socket.io.engine.close();
}

export function disconnectSocket(): void {
  // leaveMainService has already let go of the socket when the App quits.
  addressWatch.stop();

  if (!socket) return;
  socket.emit('disconnectUser');
  socket.disconnect();
  socket = null;
  outbox.clear();
}

// Main Service closes the connection once it knows that the user left, so its close confirms that the message arrived.
export async function leaveMainService(): Promise<void> {
  const current = socket;
  if (!current?.connected) return;

  await new Promise<void>((resolve) => {
    current.once('disconnect', () => resolve());
    current.emit('disconnectUser');
  });

  socket = null;
}

export function registerSocketHandlers(): void {
  ipcMain.on('start-receiving-socket-events', startReceiving);
  ipcMain.on('retry-socket', () => retryAfterBreak(socket));

  EMIT_EVENTS.forEach((event) => {
    ipcMain.handle(event, async (_, payload) => await emitWithRetry(() => socket, event, payload, EMIT_EVENT_METHODS[event]));
  });

  // The windows share it, so the same action from two of them is sent once.
  ON_EVENTS.forEach((event) => {
    ipcMain.handle(event, async (_, payload) => await outbox.send(event, payload));
  });
}

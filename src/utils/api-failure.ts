import { ApiError } from '@/shared/api-error';
import type { ApiFailure } from '@/shared/http';
import type { ACK } from '@/shared/main-service-socket';

import { createApiFailureHandler } from '@/utils/api-failure-table';
import type { ApiFailureContext } from '@/utils/api-failure-table';

import { appUpdate } from '@/main/app-update';
import { auth } from '@/main/auth';
import { popup } from '@/main/popup';

export const handleApiFailure = createApiFailureHandler({
  logout: () => auth.logout(),
  openUpdate: () => appUpdate.startRequired(),
  openAlert: (message, parameter) => void popup.open('dialogAlert', 'dialogAlert', { message, parameter }),
  openError: (message, parameter) => void popup.open('dialogError', 'dialogError', { message, parameter }),
});

type ApiFailureHandler = (failure: ApiFailure, context: ApiFailureContext) => Promise<void>;

type FailureEvents = { on: (event: 'error' | 'connect_error', callback: (failure: ApiFailure) => void) => () => void };

// The error event reports a refused write; a refused handshake is treated like a read, so losing the connection opens no dialog.
export function listenSocketFailures(socket: FailureEvents, handle: ApiFailureHandler = handleApiFailure): () => void {
  const offError = socket.on('error', (failure) => void handle(failure, { method: 'POST' }));
  const offConnectError = socket.on('connect_error', (failure) => void handle(failure, { method: 'GET' }));

  return () => {
    offError();
    offConnectError();
  };
}

// Every caller of ipc.socket.emit handles its own failure (and getShowViewer polls), so only the rows that apply to every caller run here.
export function fromAck<T>(ack: ACK<T>, handle: ApiFailureHandler = handleApiFailure): T {
  if (ack.ok) return ack.data;
  void handle(ack.error, { method: 'POST', isHandledByScreen: true });
  throw new ApiError(ack.error);
}

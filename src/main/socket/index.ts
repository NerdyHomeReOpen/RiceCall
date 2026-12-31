import type { ApiFailure, ApiResult } from '@/shared/http';
import { SOCKET_BATCH_MAX_COUNT } from '@/shared/limits';

import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const socket = {
  // Main Service tells the mic queue and the speakers only to a new connection, so the main window says when its page can hear them.
  startReceiving: (): void => {
    modules.default.startReceivingSocketEvents();
  },
  // The system says that the network is back.
  retryNow: (): void => {
    modules.default.retrySocket();
  },
  send: <T extends keyof Types.ClientToServerEvents>(event: T, ...args: Parameters<Types.ClientToServerEvents[T]>): void => {
    // Main Service refuses an event with more entries as a whole.
    for (let index = 0; index < args.length; index += SOCKET_BATCH_MAX_COUNT) {
      modules.default.socketSend(event, ...(args.slice(index, index + SOCKET_BATCH_MAX_COUNT) as typeof args));
    }
  },
  on: <T extends keyof Types.ServerToClientEvents>(event: T, callback: (...args: Parameters<Types.ServerToClientEvents[T]>) => ReturnType<Types.ServerToClientEvents[T]>): (() => void) => {
    return modules.default.listen(event, callback);
  },
  onFailure: (callback: (failure: ApiFailure) => void): (() => void) => {
    return modules.default.listen('socket-failure', callback);
  },
  emit: async <T extends keyof Types.ClientToServerEventsWithAck>(
    event: T,
    payload: Parameters<Types.ClientToServerEventsWithAck[T]>[0],
  ): Promise<ApiResult<ReturnType<Types.ClientToServerEventsWithAck[T]>>> => {
    return await modules.default.socketEmit(event, payload);
  },
};

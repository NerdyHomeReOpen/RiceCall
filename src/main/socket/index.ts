import type { ApiFailure, ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const socket = {
  send: <T extends keyof Types.ClientToServerEvents>(event: T, ...args: Parameters<Types.ClientToServerEvents[T]>): void => {
    modules.default.socketSend(event, ...args);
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

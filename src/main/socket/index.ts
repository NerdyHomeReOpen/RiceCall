import type { ApiResult } from '@/shared/http';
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
  // A failure has been explained to the user already. Status 0 says that nobody answered, which is not explained.
  send: async <T extends keyof Types.SocketActions>(event: T, payload: Parameters<Types.SocketActions[T]>[0]): Promise<ApiResult<ReturnType<Types.SocketActions[T]>>> => {
    if (!Array.isArray(payload)) return await modules.default.socketSend(event, payload);

    // Main Service refuses an event with more entries as a whole.
    const parts = Array.from({ length: Math.ceil(payload.length / SOCKET_BATCH_MAX_COUNT) }, (_, index) => payload.slice(index * SOCKET_BATCH_MAX_COUNT, (index + 1) * SOCKET_BATCH_MAX_COUNT));

    const results = await Promise.all(parts.map((part) => modules.default.socketSend(event, part as typeof payload)));
    return results.find((result) => !result.ok) ?? results[0] ?? { ok: true, data: null };
  },
  on: <T extends keyof Types.ServerToClientEvents>(event: T, callback: (...args: Parameters<Types.ServerToClientEvents[T]>) => ReturnType<Types.ServerToClientEvents[T]>): (() => void) => {
    return modules.default.listen(event, callback);
  },
  emit: async <T extends keyof Types.SocketRequests>(event: T, payload: Parameters<Types.SocketRequests[T]>[0]): Promise<ApiResult<ReturnType<Types.SocketRequests[T]>>> => {
    return await modules.default.socketEmit(event, payload);
  },
};

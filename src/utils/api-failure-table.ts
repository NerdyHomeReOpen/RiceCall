import { ACCOUNT_FAILURES, ApiError, SESSION_FAILURES, VERSION_FAILURES, isFailureIn, noResponseFailure } from '@/shared/api-error';
import type { HttpMethod } from '@/shared/api-error';
import type { ApiFailure } from '@/shared/http';

import Logger from '@/utils/logger';

// The shared handling table without any ipc facade, so the main process can load it without the renderer's modules.

export type ApiFailureContext = { method: HttpMethod; isHandledByScreen?: boolean };

export type DialogParameter = Record<string, string | number>;

// What the table's rows do on one side of IPC: the screens go through ipc, the main process calls its own functions.
export type ApiFailureActions = {
  logout: () => Promise<void>;
  openUpdate: () => void;
  openAlert: (message: string, parameter: DialogParameter) => void;
  openError: (message: string, parameter: DialogParameter) => void;
};

// Row 7 of the shared handling table: the 429 keys, told apart by key and never by status.
function isRateLimitFailure(failure: ApiFailure): boolean {
  return failure.message.startsWith('message:too-many-') || /^message:blocked-by-guest-text-.+-seconds$/.test(failure.message);
}

function suspensionParameter(failure: ApiFailure): DialogParameter {
  const until = failure.data?.suspendedUntil;
  if (until === undefined) return {};
  return { suspendedUntil: until > 0 ? new Date(until).toLocaleString() : until };
}

function waitParameter(failure: ApiFailure): DialogParameter {
  const seconds = failure.data?.retryAfterSeconds;
  return seconds === undefined ? {} : { seconds };
}

export function toFailure(error: unknown): ApiFailure {
  return error instanceof ApiError ? error.failure : noResponseFailure(error);
}

// Rows 1, 3, 4, 7, 8 and 9 of the shared handling table (design section 3); rows 5 and 6 belong to the transport.
export function createApiFailureHandler(actions: ApiFailureActions): (failure: ApiFailure, context: ApiFailureContext) => Promise<void> {
  let pendingLogout: Promise<void> | null = null;

  // Requests rejected together each report login-required, and one logout is enough for all of them.
  const logoutOnce = (): Promise<void> => {
    // Callers fire and forget the handler, so a failed logout is logged here instead of rejecting.
    pendingLogout ??= actions
      .logout()
      .catch((e: unknown) => new Logger('API').error(`Logout failed: ${e instanceof Error ? e.message : String(e)}`))
      .finally(() => (pendingLogout = null));

    return pendingLogout;
  };

  return async (failure, context) => {
    if (isFailureIn(failure, SESSION_FAILURES)) return await logoutOnce();
    if (isFailureIn(failure, VERSION_FAILURES)) return actions.openUpdate();

    if (isFailureIn(failure, ACCOUNT_FAILURES)) {
      // Logging out closes every popup, so the alert opens once logout has started and not before.
      const loggingOut = logoutOnce();

      actions.openAlert(failure.message, suspensionParameter(failure));
      return await loggingOut;
    }

    if (context.isHandledByScreen) return;
    if (isRateLimitFailure(failure)) return actions.openError(failure.message, waitParameter(failure));
    if (context.method === 'GET') return;
    actions.openError(failure.message, {});
  };
}

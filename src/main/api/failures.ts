import { ACCOUNT_FAILURES, SESSION_FAILURES, VERSION_FAILURES, isFailureIn } from '@/shared/api-error';

import type { ApiFailureListener } from '@/api/failure-events';

import { toAccountDialog } from '@/utils/failure-message';
import type { FailureDialog } from '@/utils/failure-message';
import Logger from '@/utils/logger';

export type ApiFailureActions = {
  logout: () => Promise<void>;
  openUpdate: () => void;
  openAlert: (dialog: FailureDialog) => void;
};

// The failures every request can end in, whoever sent it: an expired session, an unusable account and an old version.
export function createApiFailureListener(actions: ApiFailureActions): ApiFailureListener {
  let pendingLogout: Promise<void> | null = null;

  // Requests rejected together each report login-required, and one logout is enough for all of them.
  const logoutOnce = (): void => {
    pendingLogout ??= actions
      .logout()
      .catch((e: unknown) => new Logger('API').error(`Logout failed: ${e instanceof Error ? e.message : String(e)}`))
      .finally(() => (pendingLogout = null));
  };

  return (failure) => {
    if (isFailureIn(failure, SESSION_FAILURES)) return logoutOnce();
    if (isFailureIn(failure, VERSION_FAILURES)) return actions.openUpdate();

    if (isFailureIn(failure, ACCOUNT_FAILURES)) {
      // Logging out closes every popup, so the alert opens once logout has started and not before.
      logoutOnce();

      actions.openAlert(toAccountDialog(failure));
    }
  };
}

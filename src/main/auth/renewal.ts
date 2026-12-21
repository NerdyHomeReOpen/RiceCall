import { ACCOUNT_FAILURES, SESSION_FAILURES, VERSION_FAILURES, isFailureIn } from '@/shared/api-error';
import type { ApiFailure } from '@/shared/http';

import { toFailure } from '@/utils/api-failure-table';
import type { ApiFailureContext } from '@/utils/api-failure-table';

type VerifyResult = { success: true; token: string } | { success: false };

export type RenewalActions = {
  verify: (token: string) => Promise<VerifyResult>;
  saveToken: (token: string) => void;
  logout: () => Promise<void>;
  handleFailure: (failure: ApiFailure, context: ApiFailureContext) => Promise<void>;
};

// Only a rejected token ends the session; a network error must not log the user out.
// A version or account refusal goes to the shared table (rows 3 and 4) and is thrown on, so the requests waiting on the renewal
// fail with it: falling back to their own login-required would log out and close the update window.
export async function renewSession(token: string | null, actions: RenewalActions): Promise<boolean> {
  try {
    const response = token ? await actions.verify(token) : { success: false as const };

    if (response.success) {
      actions.saveToken(response.token);
      return true;
    }
  } catch (e) {
    const failure = toFailure(e);

    if (isFailureIn(failure, VERSION_FAILURES) || isFailureIn(failure, ACCOUNT_FAILURES)) {
      void actions.handleFailure(failure, { method: 'POST' });
      throw e;
    }

    if (!isFailureIn(failure, SESSION_FAILURES)) return false;
  }

  await actions.logout();
  return false;
}

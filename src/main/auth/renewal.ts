import { noResponseFailure } from '@/shared/api-error';
import type { ApiResult } from '@/shared/http';

export type RenewalActions = {
  verify: (token: string) => Promise<ApiResult<{ token: string }>>;
  getStoredToken: () => string;
  saveToken: (token: string) => void;
};

// Only reports what happened: whoever waited announces the failure, so a lost connection never reads as an ended session.
export async function renewSession(token: string | null, actions: RenewalActions): Promise<ApiResult<null>> {
  if (!token) return { ok: false, error: { status: 401, message: 'message:login-required' } };
  const result = await actions.verify(token);

  // The user has logged out or logged in as somebody else since. Neither a new token nor a refusal of the old one may touch what is there now.
  if (actions.getStoredToken() !== token) return { ok: false, error: noResponseFailure(new Error('The login has changed')) };

  if (!result.ok) return result;
  actions.saveToken(result.data.token);
  return { ok: true, data: null };
}

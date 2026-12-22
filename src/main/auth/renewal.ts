import type { ApiResult } from '@/shared/http';

export type RenewalActions = {
  verify: (token: string) => Promise<ApiResult<{ token: string }>>;
  saveToken: (token: string) => void;
};

// Only reports what happened: whoever waited announces the failure, so a lost connection never reads as an ended session.
export async function renewSession(token: string | null, actions: RenewalActions): Promise<ApiResult<null>> {
  if (!token) return { ok: false, error: { status: 401, message: 'message:login-required' } };
  const result = await actions.verify(token);
  if (!result.ok) return result;
  actions.saveToken(result.data.token);
  return { ok: true, data: null };
}

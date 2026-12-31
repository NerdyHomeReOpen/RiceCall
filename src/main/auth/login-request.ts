import type { ApiResult } from '@/shared/http';

// What the login page gets for an answer that no longer counts. A page shows nothing for an ended session.
export const OUTDATED_LOGIN: ApiResult<never> = { ok: false, error: { status: 401, message: 'message:login-required' } };

let latestRequest = 0;

// Gives what tells whether this is still the last thing the user did about logging in.
export function startLoginRequest(): () => boolean {
  const request = ++latestRequest;
  return () => request === latestRequest;
}

// After a change of the server, the answer of the one that was left must not log the user in to the new one.
export function dropLoginRequest(): void {
  latestRequest++;
}

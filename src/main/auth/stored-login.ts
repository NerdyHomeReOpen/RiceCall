import { ACCOUNT_FAILURES, SESSION_FAILURES, isFailureIn } from '@/shared/api-error';
import type { ApiFailure } from '@/shared/http';

const REFUSALS = [...SESSION_FAILURES, ...ACCOUNT_FAILURES];

// Anything else, such as no answer or an old version, says nothing about the login, so it stays stored for the next start.
export function isLoginRefused(failure: ApiFailure): boolean {
  return isFailureIn(failure, REFUSALS);
}

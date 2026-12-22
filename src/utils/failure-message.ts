import { CENTRAL_FAILURES, isFailureIn } from '@/shared/api-error';
import type { ApiFailure } from '@/shared/http';

export type DialogParameter = Record<string, string | number>;
export type FailureDialog = { message: string; parameter: DialogParameter };

export function suspensionParameter(failure: ApiFailure): DialogParameter {
  const until = failure.data?.suspendedUntil;
  if (until === undefined) return {};
  return { suspendedUntil: until > 0 ? new Date(until).toLocaleString() : until };
}

export function waitParameter(failure: ApiFailure): DialogParameter {
  const seconds = failure.data?.retryAfterSeconds;
  return seconds === undefined ? {} : { seconds };
}

export function toAccountDialog(failure: ApiFailure): FailureDialog {
  return { message: failure.message, parameter: suspensionParameter(failure) };
}

// The failures in CENTRAL_FAILURES have their own handling in the main process, so they get no dialog here.
export function toFailureDialog(failure: ApiFailure): FailureDialog | null {
  if (isFailureIn(failure, CENTRAL_FAILURES)) return null;
  return { message: failure.message, parameter: waitParameter(failure) };
}

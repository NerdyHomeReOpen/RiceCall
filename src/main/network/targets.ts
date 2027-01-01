import { isIP } from 'net';

const HOST_NAME_REGEX = /^(?=.{1,253}$)[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)*$/i;
const DEFAULT_DURATION_SECONDS = 3;
const MAX_DURATION_SECONDS = 60;

export function isDiagnosisTarget(target: unknown): target is string {
  return typeof target === 'string' && (isIP(target) !== 0 || HOST_NAME_REGEX.test(target));
}

export function getDiagnosisDuration(duration: unknown): number {
  if (typeof duration !== 'number' || Number.isNaN(duration)) return DEFAULT_DURATION_SECONDS;
  return Math.min(MAX_DURATION_SECONDS, Math.max(1, duration));
}

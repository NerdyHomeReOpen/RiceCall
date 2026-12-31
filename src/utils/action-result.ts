import type { ApiResult } from '@/shared/http';

const isResult = (value: unknown): value is ApiResult<unknown> => typeof value === 'object' && value !== null && 'ok' in value;

// What was asked for has been done. Anything that is no result of an action counts as done.
export const isAccepted = (value: unknown): boolean => !isResult(value) || value.ok;

// Main Service has done it or has refused it. Status 0 says that nobody answered.
export const isAnswered = (value: unknown): boolean => !isResult(value) || value.ok || value.error.status !== 0;

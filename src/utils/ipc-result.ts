import { ApiError } from '@/shared/api-error';

import type * as Types from '@/types';

// Electron turns an error thrown across IPC into a bare message, so a Main Service failure travels as a value and is thrown again on the screen's side.
export function fromIpcResult<T>(result: Types.IpcResult<T>): T {
  if (result.ok) return result.data;
  throw new ApiError(result.error);
}

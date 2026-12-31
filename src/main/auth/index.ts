import { noResponseFailure } from '@/shared/api-error';
import type { ApiFailure, ApiResult } from '@/shared/http';

import Logger from '@/utils/logger';

import { modules } from '@/main/modules';

// The call itself can reject, for example when the token cannot be saved, and the form waits for a result.
function toFailedResult(error: unknown): ApiResult<never> {
  new Logger('AUTH').error(`Auth request failed: ${error instanceof Error ? error.message : String(error)}`);
  return { ok: false, error: noResponseFailure(error) };
}

export const auth = {
  login: async (formData: { account: string; password: string; isAutoLoginEnabled: boolean }): Promise<ApiResult<{ token: string }>> => {
    return await modules.default.login(formData).catch(toFailedResult);
  },
  // The reason is for a logout the user did not ask for, and is shown on the login screen.
  logout: async (reason?: ApiFailure): Promise<void> => {
    return await modules.default.logout(reason);
  },
  register: async (formData: { account: string; password: string; email: string; name: string; locale: string }): Promise<ApiResult<null>> => {
    return await modules.default.register(formData).catch(toFailedResult);
  },
  autoLogin: async (token: string): Promise<ApiResult<{ token: string }>> => {
    return await modules.default.autoLogin(token);
  },
};

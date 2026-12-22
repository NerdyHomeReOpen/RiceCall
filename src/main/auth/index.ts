import type { ApiResult } from '@/shared/http';

import { modules } from '@/main/modules';

export const auth = {
  login: async (formData: { account: string; password: string }): Promise<ApiResult<{ token: string }>> => {
    return await modules.default.login(formData);
  },
  logout: async (): Promise<void> => {
    return await modules.default.logout();
  },
  register: async (formData: { account: string; password: string; email: string; name: string; locale: string }): Promise<ApiResult<null>> => {
    return await modules.default.register(formData);
  },
  autoLogin: async (token: string): Promise<ApiResult<{ token: string }>> => {
    return await modules.default.autoLogin(token);
  },
};

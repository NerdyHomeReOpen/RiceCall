import type { ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const i18n = {
  fetchStrings: async (request: Types.StringsRequest): Promise<ApiResult<Types.LocaleStrings>> => {
    return await modules.default.fetchStrings(request);
  },
};

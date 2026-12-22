import type { ApiResult } from '@/shared/http';

import { Env } from '@/utils/env';

import { sendRequest } from '@/api/request';

// The Discord webhook takes no token, and its url is the secret, so it is kept out of the log; a lost report is not worth resending.
export async function postErrorReport(payload: unknown): Promise<ApiResult<null>> {
  const url = Env.get().ERROR_SUBMISSION_URL;
  if (!url) return { ok: false, error: { status: 0, message: 'message:service-unavailable' } };

  return await sendRequest({
    method: 'POST',
    url,
    label: 'error report',
    init: { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) },
    toData: () => ({ data: null }),
  });
}

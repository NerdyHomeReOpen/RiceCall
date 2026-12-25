import type { ApiFailure } from '@/shared/http';

import * as ipc from '@/main/ipc';

import { toFailureDialog } from '@/utils/failure-message';

export function showFailure(failure: ApiFailure): void {
  const dialog = toFailureDialog(failure);
  if (dialog) ipc.popup.open('dialogError', 'dialogError', dialog);
}

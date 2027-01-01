import * as ipc from '@/main/ipc';

import { ANNOUNCEMENT_MAX_BYTES } from '@/shared/limits';

// Main Service refuses a longer one together with everything else that was changed, so the window stays open for it.
export function checkAnnouncementSize(announcement: string): boolean {
  const isAllowed = new TextEncoder().encode(announcement).length <= ANNOUNCEMENT_MAX_BYTES;
  if (!isAllowed) ipc.popup.open('dialogError', 'dialogError', { message: 'message:text-too-long' });
  return isAllowed;
}

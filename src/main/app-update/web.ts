import type * as Types from '@/types';

import { openFailureDialog } from '@/main/web';

// The web build has no installer, so the update window never opens there.
export function getAppUpdateState(): Types.AppUpdateState {
  return { status: 'checking' };
}

export function appUpdateOpenWebsite(): void {}
export function appUpdateContinue(): void {}
export function appUpdateQuit(): void {}

// Reloading the page loads the newest web build, so a refused version only needs the message.
export function appUpdateStartRequired(): void {
  openFailureDialog({ type: 'dialogAlert', data: { message: 'message:web-version-too-low', parameter: {} } });
}

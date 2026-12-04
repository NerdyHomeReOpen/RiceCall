import type * as Types from '@/types';

// The web build has no installer, so the update window never opens there.
export function getAppUpdateState(): Types.AppUpdateState {
  return { status: 'checking' };
}

export function appUpdateOpenWebsite(): void {}

export function appUpdateContinue(): void {}

export function appUpdateQuit(): void {}

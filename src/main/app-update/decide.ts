import type { AppUpdateState } from '@/types';

import { isInstallFailed, isMinorUpdate } from '@/main/app-update/version';

export type StartupDecision = { kind: 'open' } | { kind: 'failed'; version: string; isMajor: boolean } | { kind: 'download'; version: string; isMajor: boolean };

const CHECK_TIMEOUT_MS = 15_000;

export async function decideStartup(input: { current: string; pending: string | null; check: () => Promise<{ version: string } | null>; timeoutMs?: number }): Promise<StartupDecision> {
  const { current, pending, check, timeoutMs = CHECK_TIMEOUT_MS } = input;

  // A failed install leaves the old version running; checking again would download the same update forever.
  if (pending !== null && isInstallFailed(current, pending)) {
    return { kind: 'failed', version: pending, isMajor: !isMinorUpdate(current, pending) };
  }

  let timer: NodeJS.Timeout | undefined;

  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });

  const update = await Promise.race([check().catch(() => null), timeout]);
  clearTimeout(timer);

  // Without an answer there is no way to tell whether an update exists, so the user is let in.
  if (!update) return { kind: 'open' };

  return { kind: 'download', version: update.version, isMajor: !isMinorUpdate(current, update.version) };
}

// Quitting while installing would race the installer's own relaunch; once the App is open the window just goes away.
export function shouldQuitOnWindowClosed(isAppOpened: boolean, state: AppUpdateState): boolean {
  return !isAppOpened && state.status !== 'installing';
}

import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const appUpdate = {
  getState: (): Types.AppUpdateState => {
    return modules.default.getAppUpdateState();
  },
  onState: (callback: (state: Types.AppUpdateState) => void): (() => void) => {
    return modules.default.listen('app-update-state', callback);
  },
  openWebsite: (): void => {
    modules.default.appUpdateOpenWebsite();
  },
  continue: (): void => {
    modules.default.appUpdateContinue();
  },
  quit: (): void => {
    modules.default.appUpdateQuit();
  },
  // Main Service refused this version, so the update window opens over the App and the newest version downloads.
  startRequired: (): void => {
    modules.default.appUpdateStartRequired();
  },
};

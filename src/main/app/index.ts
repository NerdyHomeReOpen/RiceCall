import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const server = {
  select: (data: { serverDisplayId: Types.Server['displayId']; serverId: Types.Server['serverId']; sentAt: number }): void => {
    modules.default.serverSelect(data);
  },
  onSelect: (callback: (data: { serverDisplayId: Types.Server['displayId']; serverId: Types.Server['serverId']; sentAt: number }) => void): (() => void) => {
    return modules.default.listen('server-select', callback);
  },
};

export const hideDisclaimerNextTime = (): void => {
  modules.default.hideDisclaimerNextTime();
};

export const showApp = (): void => {
  modules.default.showApp();
};

export const exit = (): void => {
  modules.default.exit();
};

export const checkForUpdates = (): void => {
  modules.default.checkForUpdates();
};

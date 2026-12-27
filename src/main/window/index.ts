import { modules } from '@/main/modules';

export const window = {
  minimize: (popupId?: string): void => {
    modules.default.windowMinimize(popupId);
  },
  maximize: (): void => {
    modules.default.windowMaximize();
  },
  unmaximize: (): void => {
    modules.default.windowUnmaximize();
  },
  close: (): void => {
    modules.default.windowClose();
  },
  getIsMaximized: (): boolean => {
    return modules.default.getIsWindowMaximized();
  },
  onMaximize: (callback: () => void): (() => void) => {
    return modules.default.listen('maximize', callback);
  },
  onUnmaximize: (callback: () => void): (() => void) => {
    return modules.default.listen('unmaximize', callback);
  },
};

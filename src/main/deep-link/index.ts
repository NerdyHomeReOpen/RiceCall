import { modules } from '@/main/modules';

export const deepLink = {
  onWaiting: (callback: () => void): (() => void) => {
    return modules.default.listen('deep-link-waiting', callback);
  },
  take: (): string | null => {
    return modules.default.takeDeepLink();
  },
};

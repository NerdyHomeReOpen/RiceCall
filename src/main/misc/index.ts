import { modules } from '@/main/modules';

export const webrtc = {
  signalStateChange: (formData: { signalState: string; userId: string; channelId: string }): void => {
    modules.default.webRTCSignalStateChange(formData);
  },
};

export const deepLink = {
  onWaiting: (callback: () => void): (() => void) => {
    return modules.default.listen('deep-link-waiting', callback);
  },
  take: (): string | null => {
    return modules.default.takeDeepLink();
  },
};

export const fontList = {
  get: (): string[] => {
    return modules.default.getFontList();
  },
};

export const loopbackAudio = {
  enable: async (): Promise<void> => {
    return await modules.default.enableLoopbackAudio();
  },
  disable: async (): Promise<void> => {
    return await modules.default.disableLoopbackAudio();
  },
};

export const exit = (): void => {
  modules.default.exit();
};

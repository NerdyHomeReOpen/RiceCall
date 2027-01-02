import { modules } from '@/main/modules';

export const loopbackAudio = {
  enable: async (): Promise<void> => {
    return await modules.default.enableLoopbackAudio();
  },
  disable: async (): Promise<void> => {
    return await modules.default.disableLoopbackAudio();
  },
};

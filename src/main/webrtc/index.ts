import { modules } from '@/main/modules';

export const webrtc = {
  signalStateChange: (formData: { signalState: string; userId: string; channelId: string }): void => {
    modules.default.webRTCSignalStateChange(formData);
  },
};

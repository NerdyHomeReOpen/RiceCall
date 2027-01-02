import Logger from '@/utils/logger';

import { createPopup } from '@/main/web';

let rtcDisconnectCount = 0;

export function webRTCSignalStateChange(formData: { signalState: string; userId: string; channelId: string }): void {
  if (formData.signalState === 'disconnected') {
    rtcDisconnectCount++;
    createPopup('rtcDisconnect', 'rtcDisconnect', { count: rtcDisconnectCount });
  }

  new Logger('WEB_RTC').info(`WebRTC signal state changed: User(${formData.userId}) Channel(${formData.channelId}) state=${formData.signalState}`);
}

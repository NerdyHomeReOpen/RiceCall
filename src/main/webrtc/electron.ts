import { ipcMain } from 'electron';

import Logger from '@/utils/logger';

import { createPopup } from '@/main/electron';

let rtcDisconnectCount = 0;

export function registerWebRTCHandlers(): void {
  ipcMain.on('webRTC-signal-state-change', (_, formData: { signalState: string; userId: string; channelId: string }) => {
    if (formData.signalState === 'disconnected') {
      rtcDisconnectCount++;
      createPopup('rtcDisconnect', 'rtcDisconnect', { count: rtcDisconnectCount });
    }

    new Logger('WEB_RTC').info(`WebRTC signal state changed: User(${formData.userId}) Channel(${formData.channelId}) state=${formData.signalState}`);
  });
}

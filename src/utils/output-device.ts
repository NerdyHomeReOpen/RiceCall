import Logger from '@/utils/logger';

// Not every browser can choose the device. The sound then goes to the one of the system.
export function setOutputDevice(player: HTMLAudioElement, deviceId: string): void {
  if (typeof player.setSinkId !== 'function') return;
  player.setSinkId(deviceId).catch((e: unknown) => new Logger('WEB_RTC').warn(`Set output device failed: ${e instanceof Error ? e.message : String(e)}`));
}

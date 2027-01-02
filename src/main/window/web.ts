import { eventEmitter } from '@/main/web';

export function windowMinimize(popupId?: string): void {
  eventEmitter.emit('minimize-popup', popupId);
}

// A browser has no window of its own to enlarge.
export function windowMaximize(): void {}

export function windowUnmaximize(): void {}

export function getIsWindowMaximized(): boolean {
  return false;
}

export function windowClose(): void {
  eventEmitter.emit('close-popup');
}

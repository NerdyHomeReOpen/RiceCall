import { eventEmitter } from '@/main/web';

export function windowMinimize(popupId?: string): void {
  eventEmitter.emit('minimize-popup', popupId);
}

// The browser has the size of the window.
export function windowMaximize(): void {}

export function windowUnmaximize(): void {}

export function getIsWindowMaximized(): boolean {
  return false;
}

export function windowClose(): void {
  eventEmitter.emit('close-popup');
}

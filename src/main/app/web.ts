import { eventEmitter, store } from '@/main/web';

import Logger from '@/utils/logger';

export function hideDisclaimerNextTime(): void {
  store.set('isDisclaimerHidden', true);
}

export function showApp(): void {
  window.focus();
}

export function exit(): void {
  window.close();
}

export function serverSelect(data: { serverDisplayId: string; serverId: string; sentAt: number }): void {
  eventEmitter.emit('server-select', data);
}

export async function checkForUpdates(): Promise<void> {
  new Logger('APP').info(`Check for updates only available in desktop version`);
}

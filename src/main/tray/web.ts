import Logger from '@/utils/logger';

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Parameter kept to match Electron IPC handler signature
export function setTrayTitle(_title: string): void {
  new Logger('SYSTEM').info(`Set tray title only available in desktop version`);
}

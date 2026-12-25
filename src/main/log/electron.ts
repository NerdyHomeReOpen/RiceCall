import { ipcMain } from 'electron';
import log from 'electron-log';

// The renderer already formats each message with its origin, so these write it as is.
export function registerLogHandlers(): void {
  ipcMain.on('electron-log-info', (_, messages: string[]) => log.info(...messages));
  ipcMain.on('electron-log-warn', (_, messages: string[]) => log.warn(...messages));
  ipcMain.on('electron-log-error', (_, messages: string[]) => log.error(...messages));
}

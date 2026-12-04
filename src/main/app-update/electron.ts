import { app, ipcMain, shell } from 'electron';
import ElectronUpdater from 'electron-updater';

import type * as Types from '@/types';

import { decideStartup } from '@/main/app-update/decide';
import { isInstallFailed } from '@/main/app-update/version';
import { broadcast, checkForUpdates, createPopup, popups, store } from '@/main/electron';

import Env from '@/utils/env';
import Logger from '@/utils/logger';

const { autoUpdater } = ElectronUpdater;
const POPUP_ID = 'appUpdate';
const PROGRESS_INTERVAL_MS = 250;

let state: Types.AppUpdateState = { status: 'checking' };
let onOpenApp: (() => void) | null = null;
let isAppOpened = false;

function setState(next: Types.AppUpdateState): void {
  state = next;
  broadcast('app-update-state', state);
}

function openApp(): void {
  if (isAppOpened || !onOpenApp) return;
  isAppOpened = true;
  popups[POPUP_ID]?.destroy();
  onOpenApp();
}

function fail(version: string, isMajor: boolean, reason: string): void {
  new Logger('SYSTEM').error(`Update to ${version} failed: ${reason}`);
  setState({ status: 'failed', version, isMajor });
}

function downloadAndInstall(version: string, isMajor: boolean): void {
  let lastProgressAt = 0;

  autoUpdater.on('download-progress', (progress) => {
    const now = Date.now();
    if (now - lastProgressAt < PROGRESS_INTERVAL_MS) return;
    lastProgressAt = now;
    setState({ status: 'downloading', version, percent: Math.floor(progress.percent) });
  });

  autoUpdater.once('update-downloaded', () => {
    store.set('pendingUpdateVersion', version);
    setState({ status: 'installing', version });
    autoUpdater.quitAndInstall(true, true);
  });

  // Covers a failed download and an installer that refuses to start, such as an unsigned macOS build.
  autoUpdater.once('error', (error: Error) => fail(version, isMajor, error.message));

  setState({ status: 'downloading', version, percent: 0 });
  autoUpdater.downloadUpdate().catch((error: Error) => fail(version, isMajor, error.message));
}

export async function runStartupUpdate(open: () => void): Promise<void> {
  onOpenApp = open;
  const current = app.getVersion();
  const pending = store.get('pendingUpdateVersion');
  if (pending !== null && !isInstallFailed(current, pending)) store.set('pendingUpdateVersion', null);
  const popup = await createPopup('appUpdate', POPUP_ID, { state });

  // Closing the window from its title bar must not leave the App running with no window.
  popup.on('closed', () => {
    if (!isAppOpened) app.exit();
  });

  autoUpdater.autoDownload = false;

  const decision = await decideStartup({
    current,
    pending: store.get('pendingUpdateVersion'),
    check: async () => {
      const result = await checkForUpdates(true);
      return result?.isUpdateAvailable ? { version: result.updateInfo.version } : null;
    },
  });

  new Logger('SYSTEM').info(`Startup update decision: ${decision.kind}`);

  if (decision.kind === 'open') openApp();
  else if (decision.kind === 'failed') setState({ status: 'failed', version: decision.version, isMajor: decision.isMajor });
  else downloadAndInstall(decision.version, decision.isMajor);
}

export function registerAppUpdateHandlers(): void {
  ipcMain.on('app-update-get-state', (event) => {
    event.returnValue = state;
  });

  ipcMain.on('app-update-open-website', () => {
    shell.openExternal(Env.get().WEBSITE_PUBLIC_URL);
  });

  ipcMain.on('app-update-continue', () => {
    const canContinue = state.status === 'failed' && !state.isMajor;
    if (canContinue) openApp();
  });

  ipcMain.on('app-update-quit', () => {
    app.exit();
  });
}

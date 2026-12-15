import { app, ipcMain, shell } from 'electron';
import ElectronUpdater from 'electron-updater';

import type * as Types from '@/types';

import { decideStartup, shouldQuitOnWindowClosed } from '@/main/app-update/decide';
import { watchDownload } from '@/main/app-update/download';
import { isInstallFailed } from '@/main/app-update/version';
import { broadcast, checkForUpdates, createPopup, popups, store } from '@/main/electron';

import { Env } from '@/utils/env';
import Logger from '@/utils/logger';

const { autoUpdater } = ElectronUpdater;
const POPUP_ID = 'appUpdate';
const PROGRESS_INTERVAL_MS = 250;

let state: Types.AppUpdateState = { status: 'checking' };
let onOpenApp: (() => void) | null = null;
let isAppOpened = false;
let stopWatchingDownload: (() => void) | null = null;

function setState(next: Types.AppUpdateState): void {
  state = next;
  broadcast('app-update-state', state);
}

function stopWatching(): void {
  stopWatchingDownload?.();
  stopWatchingDownload = null;
}

function openApp(): void {
  if (isAppOpened || !onOpenApp) return;
  isAppOpened = true;
  stopWatching();

  // On Windows and Linux the App quits when its last window closes, so the App's windows must exist before this one goes.
  onOpenApp();

  popups[POPUP_ID]?.destroy();
}

function fail(version: string, isMajor: boolean, reason: string): void {
  stopWatching();
  new Logger('SYSTEM').error(`Update to ${version} failed: ${reason}`);
  setState({ status: 'failed', version, isMajor });
}

function downloadAndInstall(version: string, isMajor: boolean): void {
  let lastProgressAt = 0;

  // The error callback also covers an installer that refuses to start, such as an unsigned macOS build.
  stopWatchingDownload = watchDownload(autoUpdater, {
    onProgress: (percent) => {
      const now = Date.now();
      if (now - lastProgressAt < PROGRESS_INTERVAL_MS) return;
      lastProgressAt = now;
      setState({ status: 'downloading', version, percent: Math.floor(percent) });
    },
    onDownloaded: () => {
      store.set('pendingUpdateVersion', version);
      setState({ status: 'installing', version });
      autoUpdater.quitAndInstall(true, true);
    },
    onError: (message) => fail(version, isMajor, message),
  });

  setState({ status: 'downloading', version, percent: 0 });
  autoUpdater.downloadUpdate().catch((error: unknown) => fail(version, isMajor, error instanceof Error ? error.message : String(error)));
}

export async function runStartupUpdate(open: () => void): Promise<void> {
  onOpenApp = open;
  const current = app.getVersion();
  const pending = store.get('pendingUpdateVersion');
  if (pending !== null && !isInstallFailed(current, pending)) store.set('pendingUpdateVersion', null);
  const popup = await createPopup('appUpdate', POPUP_ID, { state });

  // Closing the window from its title bar must not leave the App running with no window.
  popup.on('closed', () => {
    if (shouldQuitOnWindowClosed(isAppOpened, state)) app.exit();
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

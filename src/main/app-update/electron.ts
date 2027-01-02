import { app, ipcMain } from 'electron';
import ElectronUpdater from 'electron-updater';

import type * as Types from '@/types';

import { broadcast, checkForUpdates, createPopup, popups, quitApp, store } from '@/main/electron';
import { openInBrowser } from '@/main/window/open-in-browser';

import { Env } from '@/utils/env';
import Logger from '@/utils/logger';

import { decideStartup, shouldQuitOnWindowClosed } from './decide';
import { watchDownload } from './download';
import { isInstallFailed } from './version';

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

export function isInstallingUpdate(): boolean {
  return state.status === 'installing';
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
  new Logger('APP_UPDATE').error(`Update to ${version} failed: ${reason}`);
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
    if (shouldQuitOnWindowClosed(isAppOpened, state)) void quitApp();
  });

  autoUpdater.autoDownload = false;

  const decision = await decideStartup({
    current,
    pending: store.get('pendingUpdateVersion'),
    check: async () => {
      const result = await checkForUpdates(true);
      return result && { version: result.updateInfo.version };
    },
  });

  new Logger('APP_UPDATE').info(`Startup update decision: ${decision.kind}`);

  if (decision.kind === 'open') openApp();
  else if (decision.kind === 'failed') setState({ status: 'failed', version: decision.version, isMajor: decision.isMajor });
  else downloadAndInstall(decision.version, decision.isMajor);
}

// Main Service refused this version (row 3 of the shared handling table): the startup window opens over the App and downloads the newest version.
export async function runRequiredUpdate(): Promise<void> {
  const isWindowOpen = !!popups[POPUP_ID] && !popups[POPUP_ID].isDestroyed();
  if (isWindowOpen || state.status === 'downloading' || state.status === 'installing') return;
  setState({ status: 'checking' });
  await createPopup('appUpdate', POPUP_ID, { state });
  autoUpdater.autoDownload = false;
  const result = await checkForUpdates(true).catch(() => null);

  // Only this check leaves the download to the window. What the App finds later downloads in the background again.
  autoUpdater.autoDownload = true;

  if (result) {
    downloadAndInstall(result.updateInfo.version, true);
    return;
  }

  // Without a version to download, the message itself links to the website.
  popups[POPUP_ID]?.destroy();

  createPopup('dialogAlert', 'dialogAlert', { message: 'message:version-too-low' }, true);
}

export function registerAppUpdateHandlers(): void {
  ipcMain.on('app-update-get-state', (event) => {
    event.returnValue = state;
  });

  ipcMain.on('app-update-open-website', () => {
    openInBrowser(Env.get().WEBSITE_PUBLIC_URL);
  });

  ipcMain.on('app-update-continue', () => {
    const canContinue = state.status === 'failed' && !state.isMajor;
    if (canContinue) openApp();
  });

  ipcMain.on('app-update-quit', () => {
    void quitApp();
  });

  ipcMain.on('app-update-start-required', () => {
    void runRequiredUpdate();
  });
}

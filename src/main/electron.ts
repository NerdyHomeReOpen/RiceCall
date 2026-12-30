import path from 'path';
import { spawn } from 'child_process';
import type { WebContents } from 'electron';
import { app, BrowserWindow, ipcMain, shell, protocol, nativeImage, Menu, Tray, net, session } from 'electron';
import { pathToFileURL } from 'url';
import type { ProgressInfo, UpdateInfo } from 'electron-updater';
import ElectronUpdater from 'electron-updater';
import serve from 'electron-serve';
import Store from 'electron-store';
import log from 'electron-log';
import { initMain } from 'electron-audio-loopback-josh';
import { t } from 'i18next';

import type * as Types from '@/types';

import { pickLocale } from '@/shared/locales';

import Logger from '@/utils/logger';
import { Env } from '@/utils/env';
import { getTokenUserId } from '@/utils/token';

import { getToken } from '@/api';
import { onApiFailure } from '@/api/failure-events';

import { convertSavedPasswords, registerAccountHandlers } from '@/main/accounts/electron';
import { registerApiHandlers } from '@/main/api/electron';
import { createApiFailureListener } from '@/main/api/failures';
import { registerAppHandlers } from '@/main/app/electron';
import { isInstallingUpdate, registerAppUpdateHandlers, runRequiredUpdate, runStartupUpdate } from '@/main/app-update/electron';
import { findUpdate } from '@/main/app-update/find';
import { AUTO_INSTANCE_FLAG, decideSecondInstance } from '@/main/instance/decide';
import { registerAuthHandlers, autoLogin, logout } from '@/main/auth/electron';
import { registerCustomThemesHandlers } from '@/main/custom-themes/electron';
import { findThemeImage } from '@/main/custom-themes/images';
import { registerDiscordRPCHandlers, configureDiscordRPC, clearDiscordPresence } from '@/main/discord/electron';
import { registerEnvHandlers } from '@/main/env/electron';
import { registerErrorHandlers } from '@/main/error/electron';
import { loadMainLocale, registerI18nHandlers } from '@/main/i18n/electron';
import { registerLogHandlers } from '@/main/log/electron';
import { registerNetworkHandlers } from '@/main/network/electron';
import { clearDirectMessages } from '@/main/popup/direct-message-queue';
import { openPopup, registerPopupHandlers } from '@/main/popup/electron';
import { registerRecordHandlers } from '@/main/record/electron';
import { registerSocketHandlers, disconnectSocket, leaveMainService } from '@/main/socket/electron';
import { registerStoreStateHandlers } from '@/main/store-state/electron';
import { convertDefaultFontSize } from '@/main/system-settings/default-font-size';
import { registerSystemHandlers } from '@/main/system-settings/electron';
import { registerTextFieldHandlers } from '@/main/text-field/electron';
import { registerTrayHandlers } from '@/main/tray/electron';
import { isWindowMaximized, maximizeWindow, registerWindowHandlers, reportMaximizedState } from '@/main/window/electron';
import { YOUTUBE_EMBED_FILTER, createEmbedRefererListener } from '@/main/window/embed-referer';
import { MAIN_WINDOW_MIN_SIZE, MainWindowStateKeeper } from '@/main/window/main-window-state';
import { createWindowOpenHandler } from '@/main/window/open-handler';

import { POPUP_SIZES, POPUP_BEHAVIORS } from '@/configs/popup';

import { DEFAULT_FONT_SIZE } from '@/constants';

const { autoUpdater } = ElectronUpdater;

export const PROFILE = (() => {
  const arg = process.argv.find((a) => a.startsWith('--profile='));
  const value = arg ? arg.slice('--profile='.length).trim() : '';
  return value || 'default';
})();

const PROFILE_SUFFIX = PROFILE === 'default' ? '' : ` (${PROFILE})`;
export const MAIN_TITLE = `RiceCall${PROFILE_SUFFIX}`;
export const VERSION_TITLE = `RiceCall v${app.getVersion()}${PROFILE_SUFFIX}`;
export const IS_DEVELOPMENT = process.argv.includes('--dev');
export const PORT = 3000;
export const PRELOAD_PATH = IS_DEVELOPMENT ? path.join(app.getAppPath(), 'preload.js') : path.join(app.getAppPath(), 'build', 'src', 'main', 'preload.js');
export const BASE_URI = IS_DEVELOPMENT ? `http://localhost:${PORT}` : 'app://-';
export const APP_ICON = getIconPath('icon');
const QUIT_TIMEOUT_MS = 2000;

export const APP_TRAY_ICON = {
  gray: getIconPath('tray_gray'),
  normal: getIconPath('tray'),
};

export let tray: Tray | null = null;
export let mainWindow: BrowserWindow | null = null;
export let authWindow: BrowserWindow | null = null;
export let popups: Record<string, BrowserWindow> = {};

// What each popup shows, null while it is being read. Kept by window, since the next one can take over an ID.
export const popupData = new WeakMap<WebContents, unknown>();

let _isLogin: boolean = false;
let _isQuitting: boolean = false;
let _isUpdateNotified: boolean = false;
let _updateCheckInterval: NodeJS.Timeout | null = null;

function getIconPath(name: string): string {
  if (IS_DEVELOPMENT) return path.join(app.getAppPath(), '..', '..', 'resources', `${name}.ico`);
  const extension = process.platform === 'win32' ? 'ico' : 'png';
  return path.join(app.getAppPath(), 'resources', `${name}.${extension}`);
}

async function openDeepLink(url: string) {
  if (!url) return;

  try {
    const { hostname } = new URL(url);

    switch (hostname) {
      case 'join':
        const serverDisplayId = new URL(url).searchParams.get('serverDisplayId');
        broadcast('deepLink', serverDisplayId);
        break;
    }
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('SYSTEM').error(`Error parsing deep link: ${errorMessage}`);
  }
}

// In a development run the executable is Electron itself, so the script and its flags have to be passed on too.
function openInstance(profile: string): void {
  const args = process.argv.slice(1).filter((arg) => !arg.startsWith('--profile=') && arg !== AUTO_INSTANCE_FLAG && !arg.startsWith('ricecall://'));
  spawn(process.execPath, [...args, `--profile=${profile}`, AUTO_INSTANCE_FLAG], { detached: true, stdio: 'ignore' }).unref();
}

function openAppWindow() {
  if (_isLogin) showMainWindow(true);
  else authWindow?.show();
}

// Every way out ends here: Electron's exit skips before-quit, and without a goodbye the user stays online until Main Service gives up on the connection.
export async function quitApp(): Promise<void> {
  if (_isQuitting) return;
  _isQuitting = true;
  mainWindowState.save();

  try {
    // The installer is already waiting for the App to end.
    if (isInstallingUpdate()) return;

    BrowserWindow.getAllWindows().forEach((window) => window.hide());
    tray?.destroy();
    tray = null;
    const limit = new Promise((resolve) => setTimeout(resolve, QUIT_TIMEOUT_MS));
    await Promise.race([Promise.all([leaveMainService(), clearDiscordPresence()]), limit]);
  } finally {
    disconnectSocket();
    app.exit();
  }
}

initMain();

if (PROFILE !== 'default') {
  app.setPath('userData', path.join(app.getPath('appData'), `RiceCall-${PROFILE}`));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_, argv) => {
    if (_isQuitting) return app.relaunch();
    const decision = decideSecondInstance(argv, PROFILE);

    if (decision.kind === 'deep-link') openDeepLink(decision.url);
    else if (decision.kind === 'open') openInstance(decision.profile);
    else openAppWindow();
  });
}

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('--no-sandbox');
}

protocol.registerSchemesAsPrivileged([{ scheme: 'local-resource', privileges: { secure: true, standard: true } }]);

const handleWindowOpen = createWindowOpenHandler((url) => shell.openExternal(url));
const appServe = serve({ directory: path.join(app.getAppPath(), 'out') });

// A window opens without the focus, but from the tray no other window of the App has it either.
async function openPopupInFront<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupOpenData<T>): Promise<void> {
  const popup = await openPopup(type, id, initialData);
  popup.once('ready-to-show', () => popup.focus());
}

function openSystemSetting(): void {
  const token = getToken();
  const userId = token && getTokenUserId(token);
  if (userId) void openPopupInFront('systemSetting', 'systemSetting', { userId });
}

export function setTrayDetail(isLogin?: boolean): void {
  if (!tray) return;
  if (isLogin !== undefined) _isLogin = isLogin;
  const trayIconPath = _isLogin ? APP_TRAY_ICON.normal : APP_TRAY_ICON.gray;

  const contextMenu = Menu.buildFromTemplate([
    {
      id: 'open-main-window',
      label: t('system:open-main-window'),
      type: 'normal',
      click: () => openAppWindow(),
    },
    { type: 'separator' },
    {
      id: 'system-setting',
      label: t('system:system-setting'),
      type: 'normal',
      enabled: _isLogin,
      click: () => openSystemSetting(),
    },
    { type: 'separator' },
    {
      id: 'about-ricecall',
      label: t('system:about-ricecall'),
      type: 'normal',
      click: () => void openPopupInFront('aboutUs', 'aboutUs', {}),
    },
    {
      id: 'official-website',
      label: t('system:official-website'),
      type: 'normal',
      click: () => void handleWindowOpen({ url: Env.get().WEBSITE_PUBLIC_URL }),
    },
    { type: 'separator' },
    {
      id: 'logout',
      label: t('system:logout'),
      type: 'normal',
      enabled: _isLogin,
      click: () => logout(),
    },
    {
      id: 'exit',
      label: t('system:exit'),
      type: 'normal',
      click: () => void quitApp(),
    },
  ]);

  tray.setImage(nativeImage.createFromPath(trayIconPath));
  tray.setContextMenu(contextMenu);
}

export function configureTray(): void {
  if (tray) tray.destroy();
  const trayIconPath = APP_TRAY_ICON.gray;
  tray = new Tray(nativeImage.createFromPath(trayIconPath));
  tray.setToolTip(VERSION_TITLE);
  tray.on('click', openAppWindow);
  setTrayDetail();
}

async function checkChannel(channel: string): Promise<ElectronUpdater.UpdateCheckResult | null> {
  const isDevChannel = channel === 'dev';
  autoUpdater.allowPrerelease = isDevChannel;
  autoUpdater.setFeedURL({ provider: 'github', owner: 'NerdyHomeReOpen', repo: 'RiceCall', channel });
  autoUpdater.allowDowngrade = isDevChannel;

  try {
    return await autoUpdater.checkForUpdates();
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('SYSTEM').error(`Cannot check for updates in ${channel} channel: ${errorMessage}`);
    throw e;
  }
}

// Rejects when the check itself failed, so a caller can tell that from being up to date.
export async function checkForUpdates(shouldForce = false): Promise<ElectronUpdater.UpdateCheckResult | null> {
  if (_isUpdateNotified && !shouldForce) return null;

  if (IS_DEVELOPMENT) {
    autoUpdater.forceDevUpdateConfig = true;
    autoUpdater.updateConfigPath = path.join(app.getAppPath(), 'dev-app-update.yml');
  }

  const channel = store.get('updateChannel');
  new Logger('SYSTEM').info(`Checking for updates, channel: ${channel}`);
  return await findUpdate(channel, checkChannel);
}

// The next interval tries again, and checkChannel already logged the reason.
function checkForUpdatesInBackground(): void {
  checkForUpdates().catch(() => null);
}

export function startCheckForUpdates(): void {
  if (_updateCheckInterval) clearInterval(_updateCheckInterval);
  _updateCheckInterval = setInterval(checkForUpdatesInBackground, store.get('updateCheckInterval'));
  checkForUpdatesInBackground();
}

export function stopCheckForUpdates(): void {
  if (_updateCheckInterval) clearInterval(_updateCheckInterval);
  _updateCheckInterval = null;
}

// Updates found while the App is open download in the background and install when it quits, so the next launch is already current.
export async function configureAutoUpdater(): Promise<void> {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', (info: UpdateInfo) => {
    new Logger('SYSTEM').info(`Update available: ${info.version}`);
    _isUpdateNotified = true;
  });

  autoUpdater.on('update-not-available', () => {
    new Logger('SYSTEM').info(`Is latest version`);
  });

  autoUpdater.on('download-progress', (progressInfo: ProgressInfo) => {
    new Logger('SYSTEM').info(`Downloading update: ${progressInfo.percent}% (${progressInfo.transferred}/${progressInfo.total})`);
  });

  autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
    new Logger('SYSTEM').info(`Update downloaded: ${info.version}, installs on quit`);
  });
}

export function configureLogger(): void {
  log.initialize();
  log.transports.file.level = 'info';
  log.transports.file.resolvePathFn = () => path.join(app.getPath('userData'), 'logs', 'main.log');
  log.transports.file.maxSize = 5 * 1024 * 1024;
  Object.assign(console, log.functions);
  log.transports.file.format = '[{level}] [{y}-{m}-{d} {h}:{i}:{s}] {text}';
}

export const store = new Store<Types.StoreType>({
  defaults: {
    accounts: {},
    locale: getSystemLocale(),
    customThemes: [],
    currentTheme: null,
    isAutoLoginEnabled: false,
    isAutoLaunchEnabled: false,
    isAlwaysOnTop: false,
    closeToTray: false,
    isStatusAutoIdleEnabled: false,
    statusAutoIdleMinutes: 10,
    isStatusAutoDndEnabled: false,
    channelUIMode: 'classic',
    font: '',
    fontSize: DEFAULT_FONT_SIZE,
    isFontSizeConverted: false,
    inputAudioDevice: '',
    outputAudioDevice: '',
    recordFormat: 'wav',
    recordSavePath: app.getPath('documents'),
    isMixEffectEnabled: false,
    mixEffectType: '',
    isAutoMixSettingEnabled: false,
    isEchoCancellationEnabled: false,
    isNoiseCancellationEnabled: false,
    isMicrophoneAmplificationEnabled: false,
    isManualMixMode: false,
    mixMode: 'all',
    speakingMode: 'auto',
    defaultSpeakingKey: '',
    disableMessageHistory: true,
    hotKeyOpenMainWindow: '',
    hotKeyScreenshot: '',
    hotKeyIncreaseVolume: '',
    hotKeyDecreaseVolume: '',
    hotKeyToggleSpeaker: '',
    hotKeyToggleMicrophone: '',
    disableAllSoundEffect: false,
    isEnterVoiceChannelSoundEnabled: true,
    isLeaveVoiceChannelSoundEnabled: true,
    isStartSpeakingSoundEnabled: true,
    isStopSpeakingSoundEnabled: true,
    isReceiveDirectMessageSoundEnabled: true,
    isReceiveChannelMessageSoundEnabled: true,
    isDisclaimerHidden: false,
    isAutoCheckForUpdatesEnabled: true,
    updateCheckInterval: 1 * 60 * 1000,
    updateChannel: 'latest',
    pendingUpdateVersion: null,
    mainWindowState: null,
    env: 'prod',
    token: '',
  },
});

const mainWindowState = new MainWindowStateKeeper(store);

export function setIsAutoLaunchEnabled(isEnabled: boolean): void {
  try {
    app.setLoginItemSettings({
      openAtLogin: isEnabled,
      openAsHidden: false,
    });
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('SYSTEM').error(`Set auto launch error: ${errorMessage}`);
  }
}

export function isAutoLaunchEnabled(): boolean {
  try {
    const settings = app.getLoginItemSettings();
    return settings.openAtLogin;
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('SYSTEM').error(`Get auto launch error: ${errorMessage}`);
    return false;
  }
}

export function getSettings(): Types.SystemSettings {
  return {
    isAutoLoginEnabled: store.get('isAutoLoginEnabled'),
    isAutoLaunchEnabled: isAutoLaunchEnabled(),
    isAlwaysOnTop: store.get('isAlwaysOnTop'),
    isStatusAutoIdleEnabled: store.get('isStatusAutoIdleEnabled'),
    statusAutoIdleMinutes: store.get('statusAutoIdleMinutes'),
    isStatusAutoDndEnabled: store.get('isStatusAutoDndEnabled'),
    channelUIMode: store.get('channelUIMode'),
    closeToTray: store.get('closeToTray'),
    font: store.get('font'),
    fontSize: store.get('fontSize'),
    inputAudioDevice: store.get('inputAudioDevice'),
    outputAudioDevice: store.get('outputAudioDevice'),
    recordFormat: store.get('recordFormat'),
    recordSavePath: store.get('recordSavePath'),
    isMixEffectEnabled: store.get('isMixEffectEnabled'),
    mixEffectType: store.get('mixEffectType'),
    isAutoMixSettingEnabled: store.get('isAutoMixSettingEnabled'),
    isEchoCancellationEnabled: store.get('isEchoCancellationEnabled'),
    isNoiseCancellationEnabled: store.get('isNoiseCancellationEnabled'),
    isMicrophoneAmplificationEnabled: store.get('isMicrophoneAmplificationEnabled'),
    isManualMixMode: store.get('isManualMixMode'),
    mixMode: store.get('mixMode'),
    speakingMode: store.get('speakingMode'),
    defaultSpeakingKey: store.get('defaultSpeakingKey'),
    disableMessageHistory: store.get('disableMessageHistory'),
    hotKeyOpenMainWindow: store.get('hotKeyOpenMainWindow'),
    hotKeyScreenshot: store.get('hotKeyScreenshot'),
    hotKeyIncreaseVolume: store.get('hotKeyIncreaseVolume'),
    hotKeyDecreaseVolume: store.get('hotKeyDecreaseVolume'),
    hotKeyToggleSpeaker: store.get('hotKeyToggleSpeaker'),
    hotKeyToggleMicrophone: store.get('hotKeyToggleMicrophone'),
    disableAllSoundEffect: store.get('disableAllSoundEffect'),
    isEnterVoiceChannelSoundEnabled: store.get('isEnterVoiceChannelSoundEnabled'),
    isLeaveVoiceChannelSoundEnabled: store.get('isLeaveVoiceChannelSoundEnabled'),
    isStartSpeakingSoundEnabled: store.get('isStartSpeakingSoundEnabled'),
    isStopSpeakingSoundEnabled: store.get('isStopSpeakingSoundEnabled'),
    isReceiveDirectMessageSoundEnabled: store.get('isReceiveDirectMessageSoundEnabled'),
    isReceiveChannelMessageSoundEnabled: store.get('isReceiveChannelMessageSoundEnabled'),
    isAutoCheckForUpdatesEnabled: store.get('isAutoCheckForUpdatesEnabled'),
    updateCheckInterval: store.get('updateCheckInterval'),
    updateChannel: store.get('updateChannel'),
  };
}

export function getSystemLocale(): Types.Locale {
  return pickLocale(app.getPreferredSystemLanguages().length ? app.getPreferredSystemLanguages() : [app.getLocale()]);
}

export async function createMainWindow(title?: string): Promise<BrowserWindow> {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.showInactive();
    mainWindow.setAlwaysOnTop(true);
    mainWindow.flashFrame(true);
    return mainWindow;
  }

  mainWindow = new BrowserWindow({
    title: title || VERSION_TITLE,
    ...mainWindowState.getInitialBounds(),
    minWidth: MAIN_WINDOW_MIN_SIZE.width,
    minHeight: MAIN_WINDOW_MIN_SIZE.height,
    thickFrame: true,
    titleBarStyle: 'hidden',
    maximizable: true,
    resizable: true,
    fullscreen: false,
    fullscreenable: true,
    hasShadow: true,
    icon: APP_ICON,
    show: false,
    webPreferences: {
      devTools: IS_DEVELOPMENT,
      webSecurity: true,
      nodeIntegration: false,
      contextIsolation: true,
      preload: PRELOAD_PATH,
      backgroundThrottling: false,
    },
    trafficLightPosition: { x: -100, y: -100 },
  });

  if (app.isPackaged || !IS_DEVELOPMENT) {
    appServe(mainWindow).then(() => {
      mainWindow?.loadURL(`${BASE_URI}`);
    });
  } else {
    mainWindow.loadURL(`${BASE_URI}`);
  }

  mainWindowState.watch(mainWindow);
  reportMaximizedState(mainWindow);

  mainWindow.on('focus', () => {
    mainWindow?.flashFrame(false);
  });

  mainWindow.on('close', (e) => {
    e.preventDefault();
    mainWindow?.hide();
  });

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow?.webContents.navigationHistory.clear();
  });

  mainWindow.webContents.setWindowOpenHandler(handleWindowOpen);
  return mainWindow;
}

// The main window is created hidden, and maximizing would show it before the user has logged in. On Windows, showing it without focus can also undo a maximize.
export function showMainWindow(shouldFocus = false): void {
  if (!mainWindow) return;
  const shouldMaximize = mainWindowState.isMaximized();

  if (shouldFocus) mainWindow.show();
  else mainWindow.showInactive();

  if (shouldMaximize && !isWindowMaximized(mainWindow)) maximizeWindow(mainWindow);
}

export async function createAuthWindow(title?: string): Promise<BrowserWindow> {
  if (authWindow && !authWindow.isDestroyed()) {
    authWindow.showInactive();
    authWindow.flashFrame(true);
    return authWindow;
  }

  authWindow = new BrowserWindow({
    title: title || VERSION_TITLE,
    width: 610,
    height: 450,
    thickFrame: true,
    titleBarStyle: 'hidden',
    maximizable: false,
    resizable: false,
    fullscreen: false,
    fullscreenable: false,
    hasShadow: true,
    icon: APP_ICON,
    show: false,
    webPreferences: {
      devTools: IS_DEVELOPMENT,
      nodeIntegration: false,
      contextIsolation: true,
      preload: PRELOAD_PATH,
      backgroundThrottling: false,
    },
    trafficLightPosition: { x: -100, y: -100 },
  });

  if (app.isPackaged || !IS_DEVELOPMENT) {
    appServe(authWindow).then(() => {
      authWindow?.loadURL(`${BASE_URI}/auth.html`);
    });
  } else {
    authWindow.loadURL(`${BASE_URI}/auth`);
  }

  authWindow.on('focus', () => {
    authWindow?.flashFrame(false);
  });

  authWindow.on('close', (e) => {
    e.preventDefault();
    void quitApp();
  });

  authWindow.webContents.on('did-finish-load', () => {
    authWindow?.webContents.navigationHistory.clear();
  });

  authWindow.webContents.setWindowOpenHandler(handleWindowOpen);
  return authWindow;
}

async function loadPopupPage(popup: BrowserWindow, type: Types.PopupType, id: string): Promise<void> {
  try {
    // appServe would load the main page first. The protocol is there without it, since electron-serve registers that when the App is ready.
    const page = app.isPackaged || !IS_DEVELOPMENT ? 'popup.html' : 'popup';

    await popup.loadURL(`${BASE_URI}/${page}?type=${type}&id=${id}`);
  } catch (e) {
    // The load of a window that is closed or replaced ends with an error too.
    if (popup.isDestroyed()) return;

    new Logger('SYSTEM').error(`Loading the page of ${type} failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}

export async function createPopup(type: Types.PopupType, id: string, initialData: unknown = {}, shouldForce = true, title?: string): Promise<BrowserWindow> {
  const fullTitle = title ? `${title} · ${MAIN_TITLE}` : VERSION_TITLE;
  const behavior = POPUP_BEHAVIORS[type] ?? { resizable: false, maximizable: false, fullscreenable: false };
  const size = POPUP_SIZES[type] ?? { width: 400, height: 300 };

  if (shouldForce) {
    if (popups[id] && !popups[id].isDestroyed()) {
      popups[id].destroy();
    }
  } else {
    if (popups[id] && !popups[id].isDestroyed()) {
      popups[id].showInactive();
      popups[id].flashFrame(true);
      return popups[id];
    }
  }

  const popup = new BrowserWindow({
    title: fullTitle,
    width: size.width,
    height: size.height,
    minWidth: size.width,
    minHeight: size.height,
    thickFrame: true,
    titleBarStyle: 'hidden',
    maximizable: behavior.maximizable,
    resizable: behavior.resizable,
    fullscreen: false,
    fullscreenable: behavior.fullscreenable,
    hasShadow: true,
    icon: APP_ICON,
    show: false,
    webPreferences: {
      devTools: IS_DEVELOPMENT,
      nodeIntegration: false,
      contextIsolation: true,
      preload: PRELOAD_PATH,
      backgroundThrottling: false,
    },
    trafficLightPosition: { x: -100, y: -100 },
  });

  popups[id] = popup;
  popupData.set(popup.webContents, initialData);
  void loadPopupPage(popup, type, id);
  ipcMain.removeAllListeners(`get-initial-data?id=${id}`);

  ipcMain.on(`get-initial-data?id=${id}`, (event) => {
    event.returnValue = popupData.get(popup.webContents);
  });

  popups[id].on('ready-to-show', () => {
    // Whoever enters a channel wants to type its password at once.
    if (type === 'channelPassword') return popups[id].show();

    popups[id].showInactive();
    popups[id].flashFrame(true);
  });

  popups[id].on('focus', () => {
    popups[id].flashFrame(false);
  });

  popups[id].on('close', (e) => {
    e.preventDefault();
    const isEmpty = popupData.get(popup.webContents) === null;
    popups[id].destroy();
    delete popups[id];

    // Messages that an empty window could not show wait for the next one.
    if (!isEmpty) clearDirectMessages(id);
  });

  reportMaximizedState(popups[id]);

  popups[id].webContents.on('did-finish-load', () => {
    popups[id]?.webContents.navigationHistory.clear();
  });

  popups[id].webContents.setWindowOpenHandler(handleWindowOpen);
  return popups[id];
}

export function closeAllPopups(): void {
  Object.values(popups).forEach((popup) => {
    if (popup && !popup.isDestroyed()) {
      popup.close();
    }
  });

  popups = {};
  clearDirectMessages();
}

export function broadcast(channel: string, ...args: unknown[]): void {
  BrowserWindow.getAllWindows().forEach((window) => {
    window.webContents.send(channel, ...args);
  });
}

export function openApp(): void {
  if (!store.get('isDisclaimerHidden')) createPopup('aboutUs', 'aboutUs');
  createAuthWindow().then((authWindow) => authWindow.showInactive());
  createMainWindow().then((mainWindow) => mainWindow.hide());
  const token = store.get('token');
  if (token) autoLogin(token);

  // The startup check turns automatic download off for itself; checks from here on download in the background.
  autoUpdater.autoDownload = true;

  if (PROFILE === 'default' && store.get('isAutoCheckForUpdatesEnabled')) startCheckForUpdates();
}

app.on('ready', async () => {
  await Env.load(store.get('env', 'prod'));
  await loadMainLocale();

  protocol.handle('local-resource', (request) => {
    const filePath = findThemeImage(app.getPath('userData'), request.url);
    return filePath ? net.fetch(pathToFileURL(filePath).toString()) : new Response(null, { status: 404 });
  });

  session.defaultSession.webRequest.onBeforeSendHeaders(
    YOUTUBE_EMBED_FILTER,
    createEmbedRefererListener(() => Env.get().WEBSITE_PUBLIC_URL),
  );

  const protocolClient = process.execPath;
  const args = !app.isPackaged && process.platform === 'win32' && process.argv[1] ? [path.resolve(process.argv[1])] : undefined;
  app.setAsDefaultProtocolClient('ricecall', app.isPackaged ? undefined : protocolClient, args);

  if (PROFILE === 'default') {
    configureAutoUpdater();
    configureDiscordRPC();
  }

  configureTray();
  configureLogger();
  convertSavedPasswords();
  convertDefaultFontSize(store);
  registerAccountHandlers();
  registerApiHandlers();
  registerAppHandlers();
  registerAuthHandlers();
  registerCustomThemesHandlers();
  registerDiscordRPCHandlers();
  registerEnvHandlers();
  registerErrorHandlers();
  registerI18nHandlers();
  registerLogHandlers();
  registerNetworkHandlers();
  registerPopupHandlers();
  registerRecordHandlers();
  registerSocketHandlers();
  registerStoreStateHandlers();
  registerSystemHandlers();
  registerTextFieldHandlers();
  registerTrayHandlers();
  registerWindowHandlers();
  registerAppUpdateHandlers();

  onApiFailure(
    createApiFailureListener({
      logout,
      openUpdate: () => void runRequiredUpdate(),
      openAlert: (dialog) => void createPopup('dialogAlert', 'dialogAlert', dialog, true),
    }),
  );

  // --check-update forces the startup check, so it can be tried in dev and with extra profiles.
  const isStartupUpdateSkipped = !process.argv.includes('--check-update') && (PROFILE !== 'default' || IS_DEVELOPMENT);

  if (isStartupUpdateSkipped) openApp();
  else runStartupUpdate(openApp);

  ipcMain.on('exit', () => {
    void quitApp();
  });
});

app.on('before-quit', (event) => {
  if (isInstallingUpdate()) {
    disconnectSocket();
    void clearDiscordPresence();
    return;
  }

  event.preventDefault();
  void quitApp();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createAuthWindow().then((authWindow) => authWindow.showInactive());
    createMainWindow().then((mainWindow) => mainWindow.showInactive());
  }
});

app.on('open-url', (event, url) => {
  event.preventDefault();
  openDeepLink(url);
});

process.on('uncaughtException', (e: unknown) => {
  const errorMessage = e instanceof Error ? e.message : String(e);
  new Logger('SYSTEM').error(`Uncaught exception: ${errorMessage}`);
});

process.on('unhandledRejection', (e: unknown) => {
  const errorMessage = e instanceof Error ? e.message : String(e);
  new Logger('SYSTEM').error(`Unhandled rejection: ${errorMessage}`);
});

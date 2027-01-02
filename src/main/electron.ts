import path from 'path';
import { spawn } from 'child_process';
import type { WebContents } from 'electron';
import { app, BrowserWindow, globalShortcut, ipcMain, shell, protocol, nativeImage, Menu, Tray, net, session } from 'electron';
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
import { isGlobalHotKey, toAccelerator } from '@/utils/hot-key';
import { getTokenUserId } from '@/utils/token';

import { getToken } from '@/api';
import { onApiFailure } from '@/api/failure-events';

import { convertSavedPasswords, registerAccountHandlers } from '@/main/accounts/electron';
import { registerApiHandlers } from '@/main/api/electron';
import { createApiFailureListener } from '@/main/api/failures';
import { registerAppHandlers } from '@/main/app/electron';
import { isInstallingUpdate, registerAppUpdateHandlers, runRequiredUpdate, runStartupUpdate } from '@/main/app-update/electron';
import { findUpdate } from '@/main/app-update/find';
import { AUTO_INSTANCE_FLAG, decideSecondInstance, findDeepLink } from '@/main/instance/decide';
import { registerAuthHandlers, openLogin, logout } from '@/main/auth/electron';
import { registerCustomThemesHandlers } from '@/main/custom-themes/electron';
import { findThemeImage } from '@/main/custom-themes/images';
import { registerDiscordRPCHandlers, configureDiscordRPC, clearDiscordPresence } from '@/main/discord/electron';
import { registerEnvHandlers } from '@/main/env/electron';
import { registerErrorHandlers } from '@/main/error/electron';
import { loadMainLocale, registerI18nHandlers } from '@/main/i18n/electron';
import { registerLogHandlers } from '@/main/log/electron';
import { registerNetworkHandlers } from '@/main/network/electron';
import { clearDirectMessages } from '@/main/popup/direct-message-queue';
import { waitUntilDrawn } from '@/main/popup/drawn';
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
import { createNavigationHandler, isPermissionGiven } from '@/main/window/page-limits';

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
const PAGE_EXTENSION = app.isPackaged || !IS_DEVELOPMENT ? '.html' : '';
export const APP_ICON = getIconPath('icon');
const QUIT_TIMEOUT_MS = 2000;

// Windows and Linux repeat a hot key that is held, by default from half a second on, and Electron has no way to turn that off.
const HOT_KEY_REPEAT_MS = 600;

export const APP_TRAY_ICON = {
  gray: getIconPath('tray_gray'),
  normal: getIconPath('tray'),
};

export let tray: Tray | null = null;
export let mainWindow: BrowserWindow | null = null;
export let authWindow: BrowserWindow | null = null;
export let popups: Record<string, BrowserWindow> = {};
let _isLogin: boolean = false;
let _isQuitting: boolean = false;
let _isUpdateNotified: boolean = false;
let _updateCheckInterval: NodeJS.Timeout | null = null;
let _lastHotKeyAt: number = 0;

// The group of the last invitation link, until the page asks for it.
let _linkedServerDisplayId: string | null = null;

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
        _linkedServerDisplayId = new URL(url).searchParams.get('serverDisplayId');
        broadcast('deep-link-waiting');
        break;
    }

    openAppWindow();
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('SYSTEM').error(`Error parsing deep link: ${errorMessage}`);
  }
}

export function takeDeepLink(): string | null {
  const serverDisplayId = _linkedServerDisplayId;
  _linkedServerDisplayId = null;
  return serverDisplayId;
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

function toggleMainWindow(): void {
  const isRepeated = Date.now() - _lastHotKeyAt < HOT_KEY_REPEAT_MS;
  _lastHotKeyAt = Date.now();
  if (isRepeated) return;

  // A window that is hidden or minimized can still have the focus.
  if (mainWindow?.isFocused() && mainWindow.isVisible()) mainWindow.minimize();
  else openAppWindow();
}

// Older versions saved any key here, also one that every program needs for typing.
export function getMainWindowHotKey(): string {
  const hotKey = store.get('hotKeyOpenMainWindow');
  return isGlobalHotKey(hotKey) ? hotKey : '';
}

export function registerMainWindowHotKey(): void {
  globalShortcut.unregisterAll();
  const hotKey = getMainWindowHotKey();
  if (!hotKey) return;

  // Electron throws for a key that it has no name for.
  try {
    const isRegistered = globalShortcut.register(toAccelerator(hotKey), toggleMainWindow);
    if (!isRegistered) new Logger('SYSTEM').warn(`Registering the hot key ${hotKey} failed: another program uses it`);
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('SYSTEM').warn(`Registering the hot key ${hotKey} failed: ${errorMessage}`);
  }
}

// Every way out ends here: Electron's exit skips before-quit, and without a goodbye the user stays online until Main Service gives up on the connection.
export async function quitApp(): Promise<void> {
  if (_isQuitting) return;
  _isQuitting = true;
  globalShortcut.unregisterAll();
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
    // Otherwise it would start with the link of this run.
    if (_isQuitting) return app.relaunch({ args: argv.slice(1) });

    const decision = decideSecondInstance(argv, PROFILE);

    if (decision.kind === 'deep-link') openDeepLink(decision.url);
    else if (decision.kind === 'open') openInstance(decision.profile);
    else openAppWindow();
  });

  const url = findDeepLink(process.argv);
  if (url) openDeepLink(url);
}

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('--no-sandbox');
}

protocol.registerSchemesAsPrivileged([{ scheme: 'local-resource', privileges: { secure: true, standard: true } }]);

const handleWindowOpen = createWindowOpenHandler((url) => shell.openExternal(url));
const handleNavigation = createNavigationHandler(BASE_URI);

app.on('web-contents-created', (_, contents) => {
  contents.on('will-navigate', handleNavigation);
});

// Registers the protocol once the App is ready. The function that it gives is not used: it always loads the main page.
serve({ directory: path.join(app.getAppPath(), 'out') });

// A window opens without the focus, but from the tray no other window of the App has it either.
async function openPopupInFront<T extends Types.PopupType>(type: T, id: string, initialData: Types.PopupInitialData[T]): Promise<void> {
  const popup = await openPopup(type, id, initialData);
  await waitUntilDrawn(popup);
  if (!popup.isDestroyed()) popup.focus();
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

function startUpdateTimer(): void {
  if (_updateCheckInterval) clearInterval(_updateCheckInterval);
  _updateCheckInterval = setInterval(checkForUpdatesInBackground, store.get('updateCheckInterval'));
}

export function startCheckForUpdates(): void {
  startUpdateTimer();
  checkForUpdatesInBackground();
}

export function restartUpdateTimer(): void {
  if (_updateCheckInterval) startUpdateTimer();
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
    autoLoginToken: '',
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
    hotKeyOpenMainWindow: getMainWindowHotKey(),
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
  mainWindow = new BrowserWindow({
    title: title || VERSION_TITLE,
    ...mainWindowState.getInitialBounds(),
    alwaysOnTop: store.get('isAlwaysOnTop'),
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

  void loadPage(mainWindow, 'main', BASE_URI);
  mainWindowState.watch(mainWindow);
  reportMaximizedState(mainWindow);

  mainWindow.on('focus', () => {
    mainWindow?.flashFrame(false);
  });

  // Alt+F4 and the taskbar do what the button in the window does. On macOS, closing its last window does not end an App.
  mainWindow.on('close', (e) => {
    e.preventDefault();

    if (process.platform === 'darwin' || store.get('closeToTray')) mainWindow?.hide();
    else void quitApp();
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

  // After a login the main window covers what was open before, such as the window about RiceCall.
  if (!shouldFocus) bringPopupsToFront(getOpenPopups());
}

function getOpenPopups(): BrowserWindow[] {
  return Object.values(popups).filter((popup) => !popup.isDestroyed());
}

// Without the focus, which can be in another program. A window that is not ready yet would appear behind the main window.
function bringPopupsToFront(openPopups: BrowserWindow[]): void {
  for (const popup of openPopups) {
    if (popup.isVisible()) popup.moveTop();
    else popup.once('show', () => popup.moveTop());
  }
}

// On Windows a chat that is open already would stay behind the main window.
export function showApp(): void {
  openAppWindow();
  bringPopupsToFront(getOpenPopups());
}

// On Windows a window whose level changes goes in front of the others there: first the login and the main window, and last the one in which the user has changed the setting.
export function setAlwaysOnTop(isEnabled: boolean, changedIn: WebContents): void {
  const openPopups = getOpenPopups().sort((a, b) => Number(a.webContents === changedIn) - Number(b.webContents === changedIn));
  for (const window of [authWindow, mainWindow, ...openPopups]) window?.setAlwaysOnTop(isEnabled);
}

export async function createAuthWindow(title?: string): Promise<BrowserWindow> {
  authWindow = new BrowserWindow({
    title: title || VERSION_TITLE,
    width: 610,
    height: 450,
    // On a lower level it would stay behind the small windows, wherever the user clicks.
    alwaysOnTop: store.get('isAlwaysOnTop'),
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

  void loadPage(authWindow, 'auth', `${BASE_URI}/auth${PAGE_EXTENSION}`);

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

async function loadPage(window: BrowserWindow, name: string, url: string): Promise<void> {
  try {
    await window.loadURL(url);
  } catch (e) {
    // The load of a window that is closed or replaced ends with an error too.
    if (window.isDestroyed()) return;

    new Logger('SYSTEM').error(`Loading the page of ${name} failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}

// Before its page has drawn the layout, a window is only a white box.
async function showOnceDrawn(popup: BrowserWindow, shouldFocus = false): Promise<void> {
  await waitUntilDrawn(popup);
  if (popup.isDestroyed()) return;
  if (shouldFocus) return popup.show();
  popup.showInactive();
  popup.flashFrame(true);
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
      void showOnceDrawn(popups[id]);
      return popups[id];
    }
  }

  const popup = new BrowserWindow({
    title: fullTitle,
    width: size.width,
    height: size.height,
    // On a lower level it would open behind the main window.
    alwaysOnTop: store.get('isAlwaysOnTop'),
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
  void loadPage(popup, type, `${BASE_URI}/popup${PAGE_EXTENSION}?type=${type}&id=${id}`);
  const giveInitialData = (event: Electron.IpcMainEvent) => void (event.returnValue = initialData);
  ipcMain.on(`get-initial-data?id=${id}`, giveInitialData);
  popup.once('closed', () => ipcMain.removeListener(`get-initial-data?id=${id}`, giveInitialData));

  // Whoever enters a channel wants to type its password at once.
  void showOnceDrawn(popup, type === 'channelPassword');

  popups[id].on('focus', () => {
    popups[id].flashFrame(false);
  });

  popups[id].on('close', (e) => {
    e.preventDefault();
    popups[id].destroy();
    delete popups[id];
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

// It appears after the login, and on macOS in front of it. Without the setting the login is not moved: it would also cover another program that the user has gone on to.
async function openAboutUs(): Promise<void> {
  const aboutUs = await createPopup('aboutUs', 'aboutUs');
  await waitUntilDrawn(aboutUs);
  if (aboutUs.isDestroyed() || !authWindow?.isVisible() || !store.get('isAlwaysOnTop')) return;
  authWindow.moveTop();
  bringPopupsToFront(getOpenPopups().filter((popup) => popup !== aboutUs));
}

export function openApp(): void {
  if (!store.get('isDisclaimerHidden')) void openAboutUs();
  createAuthWindow().then((authWindow) => authWindow.showInactive());
  createMainWindow().then((mainWindow) => mainWindow.hide());
  registerMainWindowHotKey();
  void openLogin();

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

  session.defaultSession.setPermissionRequestHandler((_, permission, callback, details) => callback(isPermissionGiven(permission, details)));
  session.defaultSession.setPermissionCheckHandler((_, permission, _origin, details) => isPermissionGiven(permission, details));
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

// macOS: a click on the icon in the Dock. A window that is there already stays where it is, below the small ones that the user may have come for.
app.on('activate', () => {
  const window = _isLogin ? mainWindow : authWindow;
  if (!window?.isVisible()) openAppWindow();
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

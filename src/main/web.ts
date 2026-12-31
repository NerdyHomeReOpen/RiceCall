import type * as Types from '@/types';

import { pickLocale } from '@/shared/locales';

import { Env } from '@/utils/env';

import { onApiFailure } from '@/api/failure-events';
import { setTokenRenewer } from '@/api';

import { convertAccounts } from '@/main/accounts/saved-accounts';
import { createApiFailureListener } from '@/main/api/failures';
import { appUpdateStartRequired } from '@/main/app-update/web';
import { convertStoredLogin } from '@/main/auth/login-token';
import { autoLogin, loginToken, logout, renewToken } from '@/main/auth/web';
import { waitForStrings } from '@/main/i18n/web';
import { convertDefaultFontSize } from '@/main/system-settings/default-font-size';

import { DEFAULT_FONT_SIZE } from '@/constants';

import packageJson from '../../package.json';
import { type LoginPageDialogData, WebStore, loginPageDialog } from './web-store';
import { eventEmitter } from './event';

export const START_TIMESTAMP = Date.now();
export const MAIN_TITLE = 'RiceCall';
export const VERSION_TITLE = `RiceCall v${packageJson.version}`;
export const IS_DEVELOPMENT = typeof process !== 'undefined' && Array.isArray(process.argv) ? process.argv.includes('--dev') : false;
export const PORT = 3000;
export const BASE_URI = `http://localhost:${PORT}`;

export const store = new WebStore({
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
    recordSavePath: '',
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

export function getSettings(): Types.SystemSettings {
  return {
    isAutoLoginEnabled: store.get('isAutoLoginEnabled'),
    isAutoLaunchEnabled: false,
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
  return pickLocale(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

export function exit(): void {
  window.close();
}

export function listen<A extends unknown[]>(channel: string, listener: (...args: A) => void): () => void {
  eventEmitter.on(channel, listener as (...args: unknown[]) => void);
  return () => eventEmitter.removeListener(channel, listener as (...args: unknown[]) => void);
}

// With load the popup opens empty and is filled when the data is there.
export function createPopup(type: Types.PopupType, id: string, initialData: unknown = {}, shouldForce = true, load?: Types.PopupLoad): void {
  eventEmitter.emit('open-popup', type, id, initialData, shouldForce, load);
}

// Only for failures that can end the session; any other dialog belongs to the page being left.
export function openFailureDialog(dialog: LoginPageDialogData): void {
  // An answer can arrive before the popups are mounted, and they take the kept dialog when they are.
  const canOpen = !loginPageDialog.isLeaving && eventEmitter.listenerCount('open-popup') > 0;

  if (canOpen) createPopup(dialog.type, dialog.type, dialog.data, true);
  else loginPageDialog.keep(dialog);
}

export function isLoginPage(): boolean {
  return window.location.pathname === '/auth';
}

export function goToLoginPage(): void {
  loginPageDialog.isLeaving = true;
  window.location.href = '/auth';
}

export function closeAllPopups(): void {
  eventEmitter.emit('close-all-popups');
}

export function getInitialData(id: string): null {
  return id ? null : null;
}

export async function enableLoopbackAudio(): Promise<void> {
  return;
}

export async function disableLoopbackAudio(): Promise<void> {
  return;
}

export * from '@/main/accounts/web';
export * from '@/main/api/web';
export * from '@/main/app/web';
export * from '@/main/app-update/web';
export * from '@/main/auth/web';
export * from '@/main/custom-themes/web';
export * from '@/main/discord/web';
export * from '@/main/env/web';
export * from '@/main/error/web';
export * from '@/main/i18n/web';
export * from '@/main/network/web';
export * from '@/main/popup/web';
export * from '@/main/record/web';
export * from '@/main/socket/web';
export * from '@/main/system-settings/web';
export * from '@/main/store-state/web';
export * from '@/main/text-field/web';
export * from '@/main/tray/web';
export * from '@/main/window/web';
export { eventEmitter };

async function onReady() {
  // Read before the popups take the dialog: a login that just failed is not tried again until the user reloads the page.
  const hasJustFailed = isLoginPage() && loginPageDialog.isKept();

  convertAccounts(store, () => null);
  convertDefaultFontSize(store);

  // Back can restore the page that was left for the login page, with its state intact.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) loginPageDialog.isLeaving = false;
  });

  onApiFailure(
    createApiFailureListener({
      logout,
      openUpdate: appUpdateStartRequired,
      openAlert: (data) => openFailureDialog({ type: 'dialogAlert', data }),
    }),
  );

  setTokenRenewer(renewToken);
  await Env.load(store.get('env'));

  // Main Service tells a user once, right after the connection, which channel to join again. The screens that hear it need their strings first.
  await waitForStrings(store.get('locale'));

  convertStoredLogin(store, loginToken, localStorage.getItem('login-account'));
  const token = loginToken.get();

  if (!token) {
    if (!isLoginPage()) window.location.replace('/auth');
    return;
  }

  if (!hasJustFailed) autoLogin(token);
}

onReady();

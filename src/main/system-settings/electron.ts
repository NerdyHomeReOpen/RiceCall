import { app, ipcMain } from 'electron';
import fontList from 'font-list';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { DEFAULT_FONT_SIZE, SYSTEM_FONT_LIST } from '@/constants';

import { changeMainLocale } from '@/main/i18n/electron';
import {
  store,
  getSettings,
  broadcast,
  isAutoLaunchEnabled,
  setIsAutoLaunchEnabled,
  setAlwaysOnTop,
  getMainWindowHotKey,
  registerMainWindowHotKey,
  getSystemLocale,
  setTrayDetail,
  restartUpdateTimer,
  startCheckForUpdates,
  stopCheckForUpdates,
} from '@/main/electron';

export function registerSystemHandlers(): void {
  ipcMain.on('get-system-settings', (event) => {
    event.returnValue = getSettings();
  });

  ipcMain.on('get-is-auto-login-enabled', (event) => {
    event.returnValue = store.get('isAutoLoginEnabled');
  });

  ipcMain.on('get-is-auto-launch-enabled', (event) => {
    event.returnValue = isAutoLaunchEnabled();
  });

  ipcMain.on('get-is-always-on-top', (event) => {
    event.returnValue = store.get('isAlwaysOnTop');
  });

  ipcMain.on('get-is-status-auto-idle-enabled', (event) => {
    event.returnValue = store.get('isStatusAutoIdleEnabled');
  });

  ipcMain.on('get-status-auto-idle-minutes', (event) => {
    event.returnValue = store.get('statusAutoIdleMinutes');
  });

  ipcMain.on('get-is-status-auto-dnd-enabled', (event) => {
    event.returnValue = store.get('isStatusAutoDndEnabled');
  });

  ipcMain.on('get-channel-ui-mode', (event) => {
    event.returnValue = store.get('channelUIMode');
  });

  ipcMain.on('get-close-to-tray', (event) => {
    event.returnValue = store.get('closeToTray');
  });

  ipcMain.on('get-font', (event) => {
    event.returnValue = store.get('font');
  });

  ipcMain.on('get-font-size', (event) => {
    event.returnValue = store.get('fontSize');
  });

  ipcMain.on('get-font-list', async (event) => {
    // The renderer blocks on this synchronous call until returnValue is set, so a failure has to answer too.
    try {
      event.returnValue = await fontList.getFonts();
    } catch (e) {
      new Logger('SYSTEM').error(`Get font list failed: ${e instanceof Error ? e.message : String(e)}`);
      event.returnValue = SYSTEM_FONT_LIST;
    }
  });

  ipcMain.on('get-input-audio-device', (event) => {
    event.returnValue = store.get('inputAudioDevice');
  });

  ipcMain.on('get-output-audio-device', (event) => {
    event.returnValue = store.get('outputAudioDevice');
  });

  ipcMain.on('get-record-format', (event) => {
    event.returnValue = store.get('recordFormat');
  });

  ipcMain.on('get-record-save-path', (event) => {
    event.returnValue = store.get('recordSavePath');
  });

  ipcMain.on('get-is-mix-effect-enabled', (event) => {
    event.returnValue = store.get('isMixEffectEnabled');
  });

  ipcMain.on('get-mix-effect-type', (event) => {
    event.returnValue = store.get('mixEffectType');
  });

  ipcMain.on('get-is-auto-mix-setting-enabled', (event) => {
    event.returnValue = store.get('isAutoMixSettingEnabled');
  });

  ipcMain.on('get-is-echo-cancellation-enabled', (event) => {
    event.returnValue = store.get('isEchoCancellationEnabled');
  });

  ipcMain.on('get-is-noise-cancellation-enabled', (event) => {
    event.returnValue = store.get('isNoiseCancellationEnabled');
  });

  ipcMain.on('get-is-microphone-amplification-enabled', (event) => {
    event.returnValue = store.get('isMicrophoneAmplificationEnabled');
  });

  ipcMain.on('get-is-manual-mix-mode', (event) => {
    event.returnValue = store.get('isManualMixMode');
  });

  ipcMain.on('get-mix-mode', (event) => {
    event.returnValue = store.get('mixMode');
  });

  ipcMain.on('get-speaking-mode', (event) => {
    event.returnValue = store.get('speakingMode');
  });

  ipcMain.on('get-default-speaking-key', (event) => {
    event.returnValue = store.get('defaultSpeakingKey');
  });

  ipcMain.on('get-disable-message-history', (event) => {
    event.returnValue = store.get('disableMessageHistory');
  });

  ipcMain.on('get-hot-key-open-main-window', (event) => {
    event.returnValue = getMainWindowHotKey();
  });

  ipcMain.on('get-hot-key-increase-volume', (event) => {
    event.returnValue = store.get('hotKeyIncreaseVolume');
  });

  ipcMain.on('get-hot-key-decrease-volume', (event) => {
    event.returnValue = store.get('hotKeyDecreaseVolume');
  });

  ipcMain.on('get-hot-key-toggle-speaker', (event) => {
    event.returnValue = store.get('hotKeyToggleSpeaker');
  });

  ipcMain.on('get-hot-key-toggle-microphone', (event) => {
    event.returnValue = store.get('hotKeyToggleMicrophone');
  });

  ipcMain.on('get-disable-all-sound-effect', (event) => {
    event.returnValue = store.get('disableAllSoundEffect');
  });

  ipcMain.on('get-is-enter-voice-channel-sound-enabled', (event) => {
    event.returnValue = store.get('isEnterVoiceChannelSoundEnabled');
  });

  ipcMain.on('get-is-leave-voice-channel-sound-enabled', (event) => {
    event.returnValue = store.get('isLeaveVoiceChannelSoundEnabled');
  });

  ipcMain.on('get-is-start-speaking-sound-enabled', (event) => {
    event.returnValue = store.get('isStartSpeakingSoundEnabled');
  });

  ipcMain.on('get-is-stop-speaking-sound-enabled', (event) => {
    event.returnValue = store.get('isStopSpeakingSoundEnabled');
  });

  ipcMain.on('get-is-receive-direct-message-sound-enabled', (event) => {
    event.returnValue = store.get('isReceiveDirectMessageSoundEnabled');
  });

  ipcMain.on('get-is-receive-channel-message-sound-enabled', (event) => {
    event.returnValue = store.get('isReceiveChannelMessageSoundEnabled');
  });

  ipcMain.on('get-is-auto-check-for-updates-enabled', (event) => {
    event.returnValue = store.get('isAutoCheckForUpdatesEnabled');
  });

  ipcMain.on('get-update-check-interval', (event) => {
    event.returnValue = store.get('updateCheckInterval');
  });

  ipcMain.on('get-update-channel', (event) => {
    event.returnValue = store.get('updateChannel');
  });

  ipcMain.on('get-locale', (event) => {
    event.returnValue = store.get('locale');
  });

  ipcMain.on('set-is-auto-login-enabled', (_, isEnabled = false) => {
    store.set('isAutoLoginEnabled', isEnabled);
    broadcast('is-auto-login-enabled', isEnabled);
  });

  ipcMain.on('set-is-auto-launch-enabled', (_, isEnabled = false) => {
    setIsAutoLaunchEnabled(isEnabled);
    broadcast('is-auto-launch-enabled', isEnabled);
  });

  ipcMain.on('set-is-always-on-top', (event, isEnabled = false) => {
    store.set('isAlwaysOnTop', isEnabled);
    broadcast('is-always-on-top', isEnabled);
    setAlwaysOnTop(isEnabled, event.sender);
  });

  ipcMain.on('set-is-status-auto-idle-enabled', (_, isEnabled = false) => {
    store.set('isStatusAutoIdleEnabled', isEnabled);
    broadcast('is-status-auto-idle-enabled', isEnabled);
  });

  ipcMain.on('set-status-auto-idle-minutes', (_, value = 10) => {
    store.set('statusAutoIdleMinutes', value);
    broadcast('status-auto-idle-minutes', value);
  });

  ipcMain.on('set-is-status-auto-dnd-enabled', (_, isEnabled = false) => {
    store.set('isStatusAutoDndEnabled', isEnabled);
    broadcast('is-status-auto-dnd-enabled', isEnabled);
  });

  ipcMain.on('set-channel-ui-mode', (_, mode = 'classic') => {
    store.set('channelUIMode', mode);
    broadcast('channel-ui-mode', mode);
  });

  ipcMain.on('set-close-to-tray', (_, isEnabled = false) => {
    store.set('closeToTray', isEnabled);
    broadcast('close-to-tray', isEnabled);
  });

  ipcMain.on('set-font', (_, font = '') => {
    store.set('font', font);
    broadcast('font', font);
  });

  ipcMain.on('set-font-size', (_, fontSize = DEFAULT_FONT_SIZE) => {
    store.set('fontSize', fontSize);
    broadcast('font-size', fontSize);
  });

  ipcMain.on('set-input-audio-device', (_, deviceId = '') => {
    store.set('inputAudioDevice', deviceId);
    broadcast('input-audio-device', deviceId);
  });

  ipcMain.on('set-output-audio-device', (_, deviceId = '') => {
    store.set('outputAudioDevice', deviceId);
    broadcast('output-audio-device', deviceId);
  });

  ipcMain.on('set-record-format', (_, format = 'wav') => {
    store.set('recordFormat', format);
    broadcast('record-format', format);
  });

  ipcMain.on('set-record-save-path', (_, path = app.getPath('documents')) => {
    store.set('recordSavePath', path);
    broadcast('record-save-path', path);
  });

  ipcMain.on('set-is-mix-effect-enabled', (_, isEnabled = false) => {
    store.set('isMixEffectEnabled', isEnabled);
    broadcast('is-mix-effect-enabled', isEnabled);
  });

  ipcMain.on('set-mix-effect-type', (_, type = '') => {
    store.set('mixEffectType', type);
    broadcast('mix-effect-type', type);
  });

  ipcMain.on('set-is-auto-mix-setting-enabled', (_, isEnabled = false) => {
    store.set('isAutoMixSettingEnabled', isEnabled);
    broadcast('is-auto-mix-setting-enabled', isEnabled);
  });

  ipcMain.on('set-is-echo-cancellation-enabled', (_, isEnabled = false) => {
    store.set('isEchoCancellationEnabled', isEnabled);
    broadcast('is-echo-cancellation-enabled', isEnabled);
  });

  ipcMain.on('set-is-noise-cancellation-enabled', (_, isEnabled = false) => {
    store.set('isNoiseCancellationEnabled', isEnabled);
    broadcast('is-noise-cancellation-enabled', isEnabled);
  });

  ipcMain.on('set-is-microphone-amplification-enabled', (_, isEnabled = false) => {
    store.set('isMicrophoneAmplificationEnabled', isEnabled);
    broadcast('is-microphone-amplification-enabled', isEnabled);
  });

  ipcMain.on('set-is-manual-mix-mode', (_, isEnabled = false) => {
    store.set('isManualMixMode', isEnabled);
    broadcast('is-manual-mix-mode', isEnabled);
  });

  ipcMain.on('set-mix-mode', (_, mode = 'all') => {
    store.set('mixMode', mode);
    broadcast('mix-mode', mode);
  });

  ipcMain.on('set-speaking-mode', (_, mode = 'key') => {
    store.set('speakingMode', mode);
    broadcast('speaking-mode', mode);
  });

  ipcMain.on('set-default-speaking-key', (_, key = '') => {
    store.set('defaultSpeakingKey', key);
    broadcast('default-speaking-key', key);
  });

  ipcMain.on('set-disable-message-history', (_, isDisabled = false) => {
    store.set('disableMessageHistory', isDisabled);
    broadcast('disable-message-history', isDisabled);
  });

  ipcMain.on('set-hot-key-open-main-window', (_, key = '') => {
    store.set('hotKeyOpenMainWindow', key);
    registerMainWindowHotKey();
    broadcast('hot-key-open-main-window', key);
  });

  ipcMain.on('set-hot-key-increase-volume', (_, key = '') => {
    store.set('hotKeyIncreaseVolume', key);
    broadcast('hot-key-increase-volume', key);
  });

  ipcMain.on('set-hot-key-decrease-volume', (_, key = '') => {
    store.set('hotKeyDecreaseVolume', key);
    broadcast('hot-key-decrease-volume', key);
  });

  ipcMain.on('set-hot-key-toggle-speaker', (_, key = '') => {
    store.set('hotKeyToggleSpeaker', key);
    broadcast('hot-key-toggle-speaker', key);
  });

  ipcMain.on('set-hot-key-toggle-microphone', (_, key = '') => {
    store.set('hotKeyToggleMicrophone', key);
    broadcast('hot-key-toggle-microphone', key);
  });

  ipcMain.on('set-disable-all-sound-effect', (_, isDisabled = false) => {
    store.set('disableAllSoundEffect', isDisabled);
    broadcast('disable-all-sound-effect', isDisabled);
  });

  ipcMain.on('set-is-enter-voice-channel-sound-enabled', (_, isEnabled = false) => {
    store.set('isEnterVoiceChannelSoundEnabled', isEnabled);
    broadcast('is-enter-voice-channel-sound-enabled', isEnabled);
  });

  ipcMain.on('set-is-leave-voice-channel-sound-enabled', (_, isEnabled = false) => {
    store.set('isLeaveVoiceChannelSoundEnabled', isEnabled);
    broadcast('is-leave-voice-channel-sound-enabled', isEnabled);
  });

  ipcMain.on('set-is-start-speaking-sound-enabled', (_, isEnabled = false) => {
    store.set('isStartSpeakingSoundEnabled', isEnabled);
    broadcast('is-start-speaking-sound-enabled', isEnabled);
  });

  ipcMain.on('set-is-stop-speaking-sound-enabled', (_, isEnabled = false) => {
    store.set('isStopSpeakingSoundEnabled', isEnabled);
    broadcast('is-stop-speaking-sound-enabled', isEnabled);
  });

  ipcMain.on('set-is-receive-direct-message-sound-enabled', (_, isEnabled = false) => {
    store.set('isReceiveDirectMessageSoundEnabled', isEnabled);
    broadcast('is-receive-direct-message-sound-enabled', isEnabled);
  });

  ipcMain.on('set-is-receive-channel-message-sound-enabled', (_, isEnabled = false) => {
    store.set('isReceiveChannelMessageSoundEnabled', isEnabled);
    broadcast('is-receive-channel-message-sound-enabled', isEnabled);
  });

  ipcMain.on('set-is-auto-check-for-updates-enabled', (_, isEnabled = false) => {
    store.set('isAutoCheckForUpdatesEnabled', isEnabled);

    if (isEnabled) startCheckForUpdates();
    else stopCheckForUpdates();

    broadcast('is-auto-check-for-updates-enabled', isEnabled);
  });

  ipcMain.on('set-update-check-interval', (_, interval = 1 * 60 * 1000) => {
    store.set('updateCheckInterval', interval);
    restartUpdateTimer();
    broadcast('update-check-interval', interval);
  });

  ipcMain.on('set-update-channel', (_, channel = 'latest') => {
    store.set('updateChannel', channel);
    broadcast('update-channel', channel);
  });

  ipcMain.on('set-locale', async (_, locale: Types.Locale = getSystemLocale()) => {
    store.set('locale', locale);
    broadcast('locale', locale);

    // Its menu shows the strings that are there when it is drawn.
    await changeMainLocale(locale);

    setTrayDetail();
  });
}

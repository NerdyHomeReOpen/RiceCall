import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const systemSettings = {
  set: (settings: Partial<Types.SystemSettings>): void => {
    if (settings.isAutoLoginEnabled !== undefined) modules.default.setIsAutoLoginEnabled(settings.isAutoLoginEnabled);
    if (settings.isAutoLaunchEnabled !== undefined) modules.default.setIsAutoLaunchEnabled(settings.isAutoLaunchEnabled);
    if (settings.isAlwaysOnTop !== undefined) modules.default.setIsAlwaysOnTop(settings.isAlwaysOnTop);
    if (settings.isStatusAutoIdleEnabled !== undefined) modules.default.setIsStatusAutoIdleEnabled(settings.isStatusAutoIdleEnabled);
    if (settings.statusAutoIdleMinutes !== undefined) modules.default.setStatusAutoIdleMinutes(settings.statusAutoIdleMinutes);
    if (settings.isStatusAutoDndEnabled !== undefined) modules.default.setIsStatusAutoDndEnabled(settings.isStatusAutoDndEnabled);
    if (settings.channelUIMode !== undefined) modules.default.setChannelUIMode(settings.channelUIMode);
    if (settings.closeToTray !== undefined) modules.default.setCloseToTray(settings.closeToTray);
    if (settings.font !== undefined) modules.default.setFont(settings.font);
    if (settings.fontSize !== undefined) modules.default.setFontSize(settings.fontSize);
    if (settings.inputAudioDevice !== undefined) modules.default.setInputAudioDevice(settings.inputAudioDevice);
    if (settings.outputAudioDevice !== undefined) modules.default.setOutputAudioDevice(settings.outputAudioDevice);
    if (settings.recordFormat !== undefined) modules.default.setRecordFormat(settings.recordFormat);
    if (settings.recordSavePath !== undefined) modules.default.setRecordSavePath(settings.recordSavePath);
    if (settings.isMixEffectEnabled !== undefined) modules.default.setIsMixEffectEnabled(settings.isMixEffectEnabled);
    if (settings.mixEffectType !== undefined) modules.default.setMixEffectType(settings.mixEffectType);
    if (settings.isAutoMixSettingEnabled !== undefined) modules.default.setIsAutoMixSettingEnabled(settings.isAutoMixSettingEnabled);
    if (settings.isEchoCancellationEnabled !== undefined) modules.default.setIsEchoCancellationEnabled(settings.isEchoCancellationEnabled);
    if (settings.isNoiseCancellationEnabled !== undefined) modules.default.setIsNoiseCancellationEnabled(settings.isNoiseCancellationEnabled);
    if (settings.isMicrophoneAmplificationEnabled !== undefined) modules.default.setIsMicrophoneAmplificationEnabled(settings.isMicrophoneAmplificationEnabled);
    if (settings.isManualMixMode !== undefined) modules.default.setIsManualMixMode(settings.isManualMixMode);
    if (settings.mixMode !== undefined) modules.default.setMixMode(settings.mixMode);
    if (settings.speakingMode !== undefined) modules.default.setSpeakingMode(settings.speakingMode);
    if (settings.defaultSpeakingKey !== undefined) modules.default.setDefaultSpeakingKey(settings.defaultSpeakingKey);
    if (settings.disableMessageHistory !== undefined) modules.default.setDisableMessageHistory(settings.disableMessageHistory);
    if (settings.hotKeyOpenMainWindow !== undefined) modules.default.setHotKeyOpenMainWindow(settings.hotKeyOpenMainWindow);
    if (settings.hotKeyIncreaseVolume !== undefined) modules.default.setHotKeyIncreaseVolume(settings.hotKeyIncreaseVolume);
    if (settings.hotKeyDecreaseVolume !== undefined) modules.default.setHotKeyDecreaseVolume(settings.hotKeyDecreaseVolume);
    if (settings.hotKeyToggleSpeaker !== undefined) modules.default.setHotKeyToggleSpeaker(settings.hotKeyToggleSpeaker);
    if (settings.hotKeyToggleMicrophone !== undefined) modules.default.setHotKeyToggleMicrophone(settings.hotKeyToggleMicrophone);
    if (settings.disableAllSoundEffect !== undefined) modules.default.setDisableAllSoundEffect(settings.disableAllSoundEffect);
    if (settings.isEnterVoiceChannelSoundEnabled !== undefined) modules.default.setIsEnterVoiceChannelSoundEnabled(settings.isEnterVoiceChannelSoundEnabled);
    if (settings.isLeaveVoiceChannelSoundEnabled !== undefined) modules.default.setIsLeaveVoiceChannelSoundEnabled(settings.isLeaveVoiceChannelSoundEnabled);
    if (settings.isStartSpeakingSoundEnabled !== undefined) modules.default.setIsStartSpeakingSoundEnabled(settings.isStartSpeakingSoundEnabled);
    if (settings.isStopSpeakingSoundEnabled !== undefined) modules.default.setIsStopSpeakingSoundEnabled(settings.isStopSpeakingSoundEnabled);
    if (settings.isReceiveDirectMessageSoundEnabled !== undefined) modules.default.setIsReceiveDirectMessageSoundEnabled(settings.isReceiveDirectMessageSoundEnabled);
    if (settings.isReceiveChannelMessageSoundEnabled !== undefined) modules.default.setIsReceiveChannelMessageSoundEnabled(settings.isReceiveChannelMessageSoundEnabled);
    if (settings.updateCheckInterval !== undefined) modules.default.setUpdateCheckInterval(settings.updateCheckInterval);
    if (settings.updateChannel !== undefined) modules.default.setUpdateChannel(settings.updateChannel);

    // Turning the checks on begins with one, which asks the source that is saved by then.
    if (settings.isAutoCheckForUpdatesEnabled !== undefined) modules.default.setIsAutoCheckForUpdatesEnabled(settings.isAutoCheckForUpdatesEnabled);
  },
  get: (): Types.SystemSettings => {
    return modules.default.getSystemSettings();
  },
  isStatusAutoIdleEnabled: {
    get: (): boolean => {
      return modules.default.getIsStatusAutoIdleEnabled();
    },
    onUpdate: (callback: (isEnabled: boolean) => void): (() => void) => {
      return modules.default.listen('is-status-auto-idle-enabled', callback);
    },
  },
  statusAutoIdleMinutes: {
    get: (): number => {
      return modules.default.getStatusAutoIdleMinutes();
    },
    onUpdate: (callback: (minutes: number) => void): (() => void) => {
      return modules.default.listen('status-auto-idle-minutes', callback);
    },
  },
  channelUIMode: {
    get: (): Types.ChannelUIMode => {
      return modules.default.getChannelUIMode();
    },
    onUpdate: (callback: (key: Types.ChannelUIMode) => void): (() => void) => {
      return modules.default.listen('channel-ui-mode', callback);
    },
  },
  closeToTray: {
    get: (): boolean => {
      return modules.default.getCloseToTray();
    },
  },
  font: {
    get: (): string => {
      return modules.default.getFont();
    },
    onUpdate: (callback: (font: string) => void): (() => void) => {
      return modules.default.listen('font', callback);
    },
  },
  fontSize: {
    get: (): number => {
      return modules.default.getFontSize();
    },
    onUpdate: (callback: (fontSize: number) => void): (() => void) => {
      return modules.default.listen('font-size', callback);
    },
  },
  inputAudioDevice: {
    get: (): string => {
      return modules.default.getInputAudioDevice();
    },
    onUpdate: (callback: (deviceId: string) => void): (() => void) => {
      return modules.default.listen('input-audio-device', callback);
    },
  },
  outputAudioDevice: {
    get: (): string => {
      return modules.default.getOutputAudioDevice();
    },
    onUpdate: (callback: (deviceId: string) => void): (() => void) => {
      return modules.default.listen('output-audio-device', callback);
    },
  },
  isEchoCancellationEnabled: {
    get: (): boolean => {
      return modules.default.getIsEchoCancellationEnabled();
    },
    onUpdate: (callback: (isEnabled: boolean) => void): (() => void) => {
      return modules.default.listen('is-echo-cancellation-enabled', callback);
    },
  },
  isNoiseCancellationEnabled: {
    get: (): boolean => {
      return modules.default.getIsNoiseCancellationEnabled();
    },
    onUpdate: (callback: (isEnabled: boolean) => void): (() => void) => {
      return modules.default.listen('is-noise-cancellation-enabled', callback);
    },
  },
  isMicrophoneAmplificationEnabled: {
    get: (): boolean => {
      return modules.default.getIsMicrophoneAmplificationEnabled();
    },
    onUpdate: (callback: (isEnabled: boolean) => void): (() => void) => {
      return modules.default.listen('is-microphone-amplification-enabled', callback);
    },
  },
  speakingMode: {
    set: (key: Types.SpeakingMode): void => {
      modules.default.setSpeakingMode(key);
    },
    get: (): Types.SpeakingMode => {
      return modules.default.getSpeakingMode();
    },
    onUpdate: (callback: (key: Types.SpeakingMode) => void): (() => void) => {
      return modules.default.listen('speaking-mode', callback);
    },
  },
  defaultSpeakingKey: {
    get: (): string => {
      return modules.default.getDefaultSpeakingKey();
    },
    onUpdate: (callback: (key: string) => void): (() => void) => {
      return modules.default.listen('default-speaking-key', callback);
    },
  },
  hotKeyIncreaseVolume: {
    get: (): string => {
      return modules.default.getHotKeyIncreaseVolume();
    },
    onUpdate: (callback: (key: string) => void): (() => void) => {
      return modules.default.listen('hot-key-increase-volume', callback);
    },
  },
  hotKeyDecreaseVolume: {
    get: (): string => {
      return modules.default.getHotKeyDecreaseVolume();
    },
    onUpdate: (callback: (key: string) => void): (() => void) => {
      return modules.default.listen('hot-key-decrease-volume', callback);
    },
  },
  hotKeyToggleSpeaker: {
    get: (): string => {
      return modules.default.getHotKeyToggleSpeaker();
    },
    onUpdate: (callback: (key: string) => void): (() => void) => {
      return modules.default.listen('hot-key-toggle-speaker', callback);
    },
  },
  hotKeyToggleMicrophone: {
    get: (): string => {
      return modules.default.getHotKeyToggleMicrophone();
    },
    onUpdate: (callback: (key: string) => void): (() => void) => {
      return modules.default.listen('hot-key-toggle-microphone', callback);
    },
  },
  disableAllSoundEffect: {
    get: (): boolean => {
      return modules.default.getDisableAllSoundEffect();
    },
    onUpdate: (callback: (isDisabled: boolean) => void): (() => void) => {
      return modules.default.listen('disable-all-sound-effect', callback);
    },
  },
  isEnterVoiceChannelSoundEnabled: {
    get: (): boolean => {
      return modules.default.getIsEnterVoiceChannelSoundEnabled();
    },
    onUpdate: (callback: (isEnabled: boolean) => void): (() => void) => {
      return modules.default.listen('is-enter-voice-channel-sound-enabled', callback);
    },
  },
  isLeaveVoiceChannelSoundEnabled: {
    get: (): boolean => {
      return modules.default.getIsLeaveVoiceChannelSoundEnabled();
    },
    onUpdate: (callback: (isEnabled: boolean) => void): (() => void) => {
      return modules.default.listen('is-leave-voice-channel-sound-enabled', callback);
    },
  },
  isStartSpeakingSoundEnabled: {
    get: (): boolean => {
      return modules.default.getIsStartSpeakingSoundEnabled();
    },
    onUpdate: (callback: (isEnabled: boolean) => void): (() => void) => {
      return modules.default.listen('is-start-speaking-sound-enabled', callback);
    },
  },
  isStopSpeakingSoundEnabled: {
    get: (): boolean => {
      return modules.default.getIsStopSpeakingSoundEnabled();
    },
    onUpdate: (callback: (isEnabled: boolean) => void): (() => void) => {
      return modules.default.listen('is-stop-speaking-sound-enabled', callback);
    },
  },
  isReceiveDirectMessageSoundEnabled: {
    get: (): boolean => {
      return modules.default.getIsReceiveDirectMessageSoundEnabled();
    },
    onUpdate: (callback: (isEnabled: boolean) => void): (() => void) => {
      return modules.default.listen('is-receive-direct-message-sound-enabled', callback);
    },
  },
  isReceiveChannelMessageSoundEnabled: {
    get: (): boolean => {
      return modules.default.getIsReceiveChannelMessageSoundEnabled();
    },
    onUpdate: (callback: (isEnabled: boolean) => void): (() => void) => {
      return modules.default.listen('is-receive-channel-message-sound-enabled', callback);
    },
  },
  updateChannel: {
    set: (channel: string): void => {
      modules.default.setUpdateChannel(channel);
    },
  },
  locale: {
    set: (locale: Types.Locale): void => {
      modules.default.setLocale(locale);
    },
    get: (): Types.Locale => {
      return modules.default.getLocale();
    },
    onUpdate: (callback: (locale: Types.Locale) => void): (() => void) => {
      return modules.default.listen('locale', callback);
    },
  },
};

export const fontList = {
  get: (): string[] => {
    return modules.default.getFontList();
  },
};

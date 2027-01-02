import type { ReactNode } from 'react';
import React, { createContext, useContext, useEffect, useRef, useCallback, useMemo } from 'react';

import * as ipc from '@/main/ipc';

import { useAudioDevice } from '@/hooks/useAudioDevice';

import Logger from '@/utils/logger';
import { setOutputDevice } from '@/utils/output-device';

interface SoundPlayerContextType {
  playSound: (sound: 'enterVoiceChannel' | 'leaveVoiceChannel' | 'receiveChannelMessage' | 'receiveDirectMessage' | 'startSpeaking' | 'stopSpeaking', shouldForce?: boolean) => void;
}

const SoundPlayerContext = createContext<SoundPlayerContextType | null>(null);

export const useSoundPlayer = (): SoundPlayerContextType => {
  const context = useContext(SoundPlayerContext);
  if (!context) throw new Error('useSoundPlayer must be used within a SoundEffectProvider');
  return context;
};

interface SoundPlayerProviderProps {
  children: ReactNode;
}

const SoundPlayerProvider = ({ children }: SoundPlayerProviderProps): React.JSX.Element => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const disableAllSoundEffectRef = useRef(false);
  const isEnterVoiceChannelSoundEnabledRef = useRef(false);
  const isLeaveVoiceChannelSoundEnabledRef = useRef(false);
  const isStartSpeakingSoundEnabledRef = useRef(false);
  const isStopSpeakingSoundEnabledRef = useRef(false);
  const isReceiveDirectMessageSoundEnabledRef = useRef(false);
  const isReceiveChannelMessageSoundEnabledRef = useRef(false);
  const outputDeviceIdRef = useRef<string>('');
  const { deviceId: outputDeviceId } = useAudioDevice('audiooutput');

  const playSound = useCallback((sound: 'enterVoiceChannel' | 'leaveVoiceChannel' | 'receiveChannelMessage' | 'receiveDirectMessage' | 'startSpeaking' | 'stopSpeaking', shouldForce?: boolean) => {
    new Logger('SOUND_PLAYER').info(`Play sound: ${sound} in ${window.location.href}`);
    if (disableAllSoundEffectRef.current && !shouldForce) return;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const { source, isEnabledRef } = {
      enterVoiceChannel: { source: '/sounds/JoinVoiceChannel.mp3', isEnabledRef: isEnterVoiceChannelSoundEnabledRef },
      leaveVoiceChannel: { source: '/sounds/LeaveVoiceChannel.mp3', isEnabledRef: isLeaveVoiceChannelSoundEnabledRef },
      receiveChannelMessage: { source: '/sounds/ReceiveChannelMsg.mp3', isEnabledRef: isReceiveChannelMessageSoundEnabledRef },
      receiveDirectMessage: { source: '/sounds/ReceiveDirectMsg.mp3', isEnabledRef: isReceiveDirectMessageSoundEnabledRef },
      startSpeaking: { source: '/sounds/MicKeyDown.mp3', isEnabledRef: isStartSpeakingSoundEnabledRef },
      stopSpeaking: { source: '/sounds/MicKeyUp.mp3', isEnabledRef: isStopSpeakingSoundEnabledRef },
    }[sound];

    if (!isEnabledRef.current && !shouldForce) return;
    audioRef.current = new Audio(source);
    setOutputDevice(audioRef.current, outputDeviceIdRef.current);
    audioRef.current.volume = 0.5;
    audioRef.current.play().catch((e: unknown) => new Logger('SOUND_PLAYER').warn(`Playing the sound ${sound} failed: ${e instanceof Error ? e.message : String(e)}`));
  }, []);

  useEffect(() => {
    new Logger('SOUND_PLAYER').info(`Output device updated: ${outputDeviceId}`);
    outputDeviceIdRef.current = outputDeviceId;
  }, [outputDeviceId]);

  useEffect(() => {
    const changeDisableAllSoundEffect = (isDisabled: boolean) => {
      new Logger('SOUND_PLAYER').info(`Disable all sound effect updated: ${isDisabled}`);
      disableAllSoundEffectRef.current = isDisabled;
    };

    const changeIsEnterVoiceChannelSoundEnabled = (isEnabled: boolean) => {
      new Logger('SOUND_PLAYER').info(`Enter voice channel sound updated: ${isEnabled}`);
      isEnterVoiceChannelSoundEnabledRef.current = isEnabled;
    };

    const changeIsLeaveVoiceChannelSoundEnabled = (isEnabled: boolean) => {
      new Logger('SOUND_PLAYER').info(`Leave voice channel sound updated: ${isEnabled}`);
      isLeaveVoiceChannelSoundEnabledRef.current = isEnabled;
    };

    const changeIsStartSpeakingSoundEnabled = (isEnabled: boolean) => {
      new Logger('SOUND_PLAYER').info(`Start speaking sound updated: ${isEnabled}`);
      isStartSpeakingSoundEnabledRef.current = isEnabled;
    };

    const changeIsStopSpeakingSoundEnabled = (isEnabled: boolean) => {
      new Logger('SOUND_PLAYER').info(`Stop speaking sound updated: ${isEnabled}`);
      isStopSpeakingSoundEnabledRef.current = isEnabled;
    };

    const changeIsReceiveDirectMessageSoundEnabled = (isEnabled: boolean) => {
      new Logger('SOUND_PLAYER').info(`Receive direct message sound updated: ${isEnabled}`);
      isReceiveDirectMessageSoundEnabledRef.current = isEnabled;
    };

    const changeIsReceiveChannelMessageSoundEnabled = (isEnabled: boolean) => {
      new Logger('SOUND_PLAYER').info(`Receive channel message sound updated: ${isEnabled}`);
      isReceiveChannelMessageSoundEnabledRef.current = isEnabled;
    };

    changeDisableAllSoundEffect(ipc.systemSettings.disableAllSoundEffect.get());
    changeIsEnterVoiceChannelSoundEnabled(ipc.systemSettings.isEnterVoiceChannelSoundEnabled.get());
    changeIsLeaveVoiceChannelSoundEnabled(ipc.systemSettings.isLeaveVoiceChannelSoundEnabled.get());
    changeIsStartSpeakingSoundEnabled(ipc.systemSettings.isStartSpeakingSoundEnabled.get());
    changeIsStopSpeakingSoundEnabled(ipc.systemSettings.isStopSpeakingSoundEnabled.get());
    changeIsReceiveDirectMessageSoundEnabled(ipc.systemSettings.isReceiveDirectMessageSoundEnabled.get());
    changeIsReceiveChannelMessageSoundEnabled(ipc.systemSettings.isReceiveChannelMessageSoundEnabled.get());

    const unsubscribes = [
      ipc.systemSettings.disableAllSoundEffect.onUpdate(changeDisableAllSoundEffect),
      ipc.systemSettings.isEnterVoiceChannelSoundEnabled.onUpdate(changeIsEnterVoiceChannelSoundEnabled),
      ipc.systemSettings.isLeaveVoiceChannelSoundEnabled.onUpdate(changeIsLeaveVoiceChannelSoundEnabled),
      ipc.systemSettings.isStartSpeakingSoundEnabled.onUpdate(changeIsStartSpeakingSoundEnabled),
      ipc.systemSettings.isStopSpeakingSoundEnabled.onUpdate(changeIsStopSpeakingSoundEnabled),
      ipc.systemSettings.isReceiveDirectMessageSoundEnabled.onUpdate(changeIsReceiveDirectMessageSoundEnabled),
      ipc.systemSettings.isReceiveChannelMessageSoundEnabled.onUpdate(changeIsReceiveChannelMessageSoundEnabled),
    ];

    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, []);

  const contextValue = useMemo(() => ({ playSound }), [playSound]);
  return <SoundPlayerContext.Provider value={contextValue}>{children}</SoundPlayerContext.Provider>;
};

SoundPlayerProvider.displayName = 'SoundPlayerProvider';

export default SoundPlayerProvider;

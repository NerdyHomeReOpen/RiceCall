import React, { useCallback, useContext, createContext, useMemo, useEffect } from 'react';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import { useAudioDevice } from '@/hooks/useAudioDevice';
import { useMissingDeviceNotice } from '@/hooks/useMissingDeviceNotice';
import { logFailure } from '@/hooks/web-rtc/log-failure';
import { useSharedRefs } from '@/hooks/web-rtc/useSharedRefs';
import { useVoiceQualityLog } from '@/hooks/web-rtc/useVoiceQualityLog';
import { useAudioContext } from '@/hooks/web-rtc/useAudioContext';
import { useMicAudio } from '@/hooks/web-rtc/useMicAudio';
import { useSpeakerAudio } from '@/hooks/web-rtc/useSpeakerAudio';
import { useMixAudio } from '@/hooks/web-rtc/useMixAudio';
import { useRecording } from '@/hooks/web-rtc/useRecording';
import { useSFUTransport } from '@/hooks/web-rtc/useSFUTransport';

import { useSoundPlayer } from './SoundPlayer';

interface WebRTCContextType {
  startSpeaking: () => void;
  stopSpeaking: () => void;
  startMixing: () => void;
  stopMixing: () => void;
  startRecording: () => void;
  stopRecording: () => void;
  muteUser: (userId: string) => void;
  unmuteUser: (userId: string) => void;
  pressSpeakKey: () => void;
  releaseSpeakKey: () => void;
  takeMic: (channelId: string) => Promise<void>;
  releaseMic: () => void;
  toggleMixMode: () => void;
  toggleRecording: () => void;
  toggleSpeakerMuted: () => void;
  toggleMicMuted: () => void;
  changeBitrate: (bitrate: number) => void;
  changeMicVolume: (volume: number) => void;
  changeMixVolume: (volume: number) => void;
  changeSpeakerVolume: (volume: number) => void;
  addSpeakerVolume: (value?: number) => void;
  subtractSpeakerVolume: (value?: number) => void;
  changeVoiceThreshold: (voiceThreshold: number) => void;
}

const WebRTCContext = createContext<WebRTCContextType | null>(null);

export const useWebRTC = (): WebRTCContextType => {
  const context = useContext(WebRTCContext);
  if (!context) throw new Error('useWebRTC must be used within a WebRTCProvider');
  return context;
};

interface WebRTCProviderProps {
  children: React.ReactNode;
}

const WebRTCProvider = ({ children }: WebRTCProviderProps): React.JSX.Element => {
  const { playSound } = useSoundPlayer();
  const refs = useSharedRefs();
  const microphone = useAudioDevice('audioinput');
  const speakers = useAudioDevice('audiooutput');
  useMissingDeviceNotice(microphone.missingName, speakers.missingName);
  useVoiceQualityLog(refs);
  const { initAudioContext } = useAudioContext(refs);
  const { startSpeaking, stopSpeaking, pressSpeakKey, releaseSpeakKey, changeMicVolume, toggleMicMuted } = useMicAudio(refs, { inputAudioDevice: microphone.deviceId, initAudioContext, playSound });

  const { initSpeakerAudio, removeSpeakerAudio, changeSpeakerVolume, addSpeakerVolume, subtractSpeakerVolume, toggleSpeakerMuted } = useSpeakerAudio(refs, {
    outputAudioDevice: speakers.deviceId,
    initAudioContext,
  });

  const { startMixing, stopMixing, toggleMixMode, changeMixVolume } = useMixAudio(refs, { initAudioContext });
  const { startRecording, stopRecording, toggleRecording } = useRecording(refs, { initAudioContext });
  const { takeMic, releaseMic, muteUser, unmuteUser, changeBitrate } = useSFUTransport(refs, { initAudioContext, initSpeakerAudio, removeSpeakerAudio, startSpeaking, stopSpeaking, releaseSpeakKey });

  const initLocalStorage = useCallback(() => {
    const micVolume = parseInt(window.localStorage.getItem('mic-volume') ?? '100');
    const speakerVolume = parseInt(window.localStorage.getItem('speaker-volume') ?? '100');
    const localMutedById = window.localStorage.getItem('muted-by-id') ?? '{}';
    const localVoiceThreshold = window.localStorage.getItem('voice-threshold') ?? '1';

    Store.store.dispatch(
      Store.setWebRTC({
        micVolume,
        speakerVolume,
        isMicMuted: micVolume === 0,
        isSpeakerMuted: speakerVolume === 0,
        mutedById: JSON.parse(localMutedById),
        voiceThreshold: parseInt(localVoiceThreshold),
      }),
    );
  }, []);

  const changeVoiceThreshold = useCallback((voiceThreshold: number) => {
    Store.store.dispatch(Store.setWebRTC({ voiceThreshold }));
    window.localStorage.setItem('voice-threshold', voiceThreshold.toString());
  }, []);

  useEffect(() => {
    initLocalStorage();
    initAudioContext().catch(logFailure('Initialize audio context'));
  }, [initLocalStorage, initAudioContext]);

  useEffect(() => {
    const unsubscribe = ipc.sfuDiagnosis.onRequest(() => ipc.sfuDiagnosis.response(refs.sfuAddressRef.current));
    return () => unsubscribe();
  }, [refs.sfuAddressRef]);

  const contextValue = useMemo(
    () => ({
      startSpeaking,
      stopSpeaking,
      startMixing,
      stopMixing,
      startRecording,
      stopRecording,
      muteUser,
      unmuteUser,
      pressSpeakKey,
      releaseSpeakKey,
      takeMic,
      releaseMic,
      toggleMixMode,
      toggleRecording,
      toggleSpeakerMuted,
      toggleMicMuted,
      changeBitrate,
      changeMicVolume,
      changeMixVolume,
      changeSpeakerVolume,
      addSpeakerVolume,
      subtractSpeakerVolume,
      changeVoiceThreshold,
    }),
    [
      startSpeaking,
      stopSpeaking,
      startMixing,
      stopMixing,
      startRecording,
      stopRecording,
      muteUser,
      unmuteUser,
      pressSpeakKey,
      releaseSpeakKey,
      takeMic,
      releaseMic,
      toggleMixMode,
      toggleRecording,
      toggleSpeakerMuted,
      toggleMicMuted,
      changeBitrate,
      changeMicVolume,
      changeMixVolume,
      changeSpeakerVolume,
      addSpeakerVolume,
      subtractSpeakerVolume,
      changeVoiceThreshold,
    ],
  );

  return <WebRTCContext.Provider value={contextValue}>{children}</WebRTCContext.Provider>;
};

WebRTCProvider.displayName = 'WebRTCProvider';

export default WebRTCProvider;

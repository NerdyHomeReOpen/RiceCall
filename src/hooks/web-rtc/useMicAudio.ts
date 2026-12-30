import { useCallback, useEffect, useRef } from 'react';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import Logger from '@/utils/logger';

import { logFailure } from './log-failure';
import type { SharedRefs } from './useSharedRefs';
import { createSpeakingCheck } from './detect-speaking';
import { getPreviousVolume } from './previous-volume';

interface UseMicAudioDependencies {
  initAudioContext: () => Promise<void>;
  playSound: (sound: 'startSpeaking' | 'stopSpeaking' | 'enterVoiceChannel' | 'leaveVoiceChannel' | 'receiveChannelMessage' | 'receiveDirectMessage', shouldForce?: boolean) => void;
}

export type UseMicAudioResult = {
  initMicAudio: (stream: MediaStream) => Promise<void>;
  removeMicAudio: () => void;
  startSpeaking: () => void;
  stopSpeaking: () => void;
  pressSpeakKey: () => void;
  releaseSpeakKey: () => void;
  changeMicVolume: (volume: number) => void;
  toggleMicMuted: () => void;
};

export const useMicAudio = (refs: SharedRefs, { initAudioContext, playSound }: UseMicAudioDependencies): UseMicAudioResult => {
  const {
    audioContextRef,
    inputDestinationRef,
    inputAnalyserRef,
    micNodesRef,
    recorderGainRef,
    speakingChecksRef,
    isMicrophoneAmplificationEnabledRef,
    inputAudioDeviceRef,
    isEchoCancellationEnabledRef,
    isNoiseCancellationEnabledRef,
    audioProducerRef,
  } = refs;

  // Counts every request for the microphone and every release, so that a stream that comes too late is closed.
  const micRequestIdRef = useRef(0);

  const removeMicAudio = useCallback(() => {
    delete speakingChecksRef.current['user'];

    if (micNodesRef.current) {
      const { stream, source, gain } = micNodesRef.current;
      if (source) source.disconnect();
      if (gain) gain.disconnect();
      if (stream) stream.getTracks().forEach((t) => t.stop());
      micNodesRef.current = { stream: null, source: null, gain: null };
    }

    Store.store.dispatch(Store.setSpeakingId({ id: 'user', isSpeaking: false }));
  }, [speakingChecksRef, micNodesRef]);

  const initMicAudio = useCallback(
    async (stream: MediaStream) => {
      if (!audioContextRef.current || !inputDestinationRef.current || !inputAnalyserRef.current) return;
      removeMicAudio();

      stream.getAudioTracks().forEach((track) => {
        const { speakingMode, isSpeakKeyPressed } = Store.store.getState().webrtc;
        track.enabled = speakingMode === 'key' ? isSpeakKeyPressed : true;
      });

      const sourceNode = audioContextRef.current.createMediaStreamSource(stream);
      const gainNode = audioContextRef.current.createGain();
      gainNode.gain.value = Store.store.getState().webrtc.micVolume / (isMicrophoneAmplificationEnabledRef.current ? 20 : 100);
      micNodesRef.current = { stream, source: sourceNode, gain: gainNode };
      sourceNode.connect(gainNode);
      gainNode.connect(inputDestinationRef.current);
      gainNode.connect(inputAnalyserRef.current);
      if (recorderGainRef.current) gainNode.connect(recorderGainRef.current);
      speakingChecksRef.current['user'] = createSpeakingCheck('user', inputAnalyserRef.current, audioProducerRef);
      const newTrack = inputDestinationRef.current.stream.getAudioTracks()[0];

      if (audioProducerRef.current && !audioProducerRef.current.closed && newTrack) {
        try {
          await audioProducerRef.current.replaceTrack({ track: newTrack });
          audioProducerRef.current.resume();
        } catch (e) {
          new Logger('WEB_RTC').warn(`Replace microphone audio track failed: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    },
    [removeMicAudio, audioContextRef, inputDestinationRef, inputAnalyserRef, micNodesRef, recorderGainRef, isMicrophoneAmplificationEnabledRef, speakingChecksRef, audioProducerRef],
  );

  const openMicrophone = useCallback(async () => {
    const requestId = ++micRequestIdRef.current;
    let stream: MediaStream | null = null;

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 2,
          echoCancellation: isEchoCancellationEnabledRef.current,
          noiseSuppression: isNoiseCancellationEnabledRef.current,
          autoGainControl: false,
          ...(inputAudioDeviceRef.current ? { deviceId: { exact: inputAudioDeviceRef.current } } : {}),
        },
      });

      if (!audioContextRef.current) await initAudioContext();

      if (micRequestIdRef.current !== requestId) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      await initMicAudio(stream);
      Store.store.dispatch(Store.setWebRTC({ isMicAvailable: true }));
    } catch (e) {
      logFailure('Start microphone')(e);

      // A microphone that was opened but cannot be used must not stay on.
      stream?.getTracks().forEach((track) => track.stop());

      if (stream && micNodesRef.current.stream === stream) removeMicAudio();

      // The microphone from before still works when another one cannot be had. The user keeps the mic, which also carries the mixed sound.
      if (micRequestIdRef.current !== requestId || micNodesRef.current.stream) return;

      Store.store.dispatch(Store.setWebRTC({ isMicAvailable: false }));
      void ipc.popup.open('dialogError', 'dialogError', { message: 'message:microphone-unavailable' });
    }
  }, [initAudioContext, initMicAudio, removeMicAudio, audioContextRef, micNodesRef, isEchoCancellationEnabledRef, isNoiseCancellationEnabledRef, inputAudioDeviceRef]);

  const startSpeaking = useCallback(() => {
    void openMicrophone();
    Store.store.dispatch(Store.setWebRTC({ isMicTaken: true }));
  }, [openMicrophone]);

  const stopSpeaking = useCallback(() => {
    micRequestIdRef.current++;
    removeMicAudio();

    // The key can still be held. Its release comes too late for the next time the mic is taken.
    Store.store.dispatch(Store.setWebRTC({ isMicTaken: false, isMicAvailable: true, isSpeakKeyPressed: false }));
  }, [removeMicAudio]);

  const pressSpeakKey = useCallback(() => {
    const { speakingMode, isMicTaken } = Store.store.getState().webrtc;
    if (speakingMode !== 'key' || !isMicTaken) return;
    playSound('startSpeaking');

    micNodesRef.current.stream?.getAudioTracks().forEach((track) => {
      track.enabled = true;
    });

    Store.store.dispatch(Store.setWebRTC({ isSpeakKeyPressed: true }));
  }, [playSound, micNodesRef]);

  const releaseSpeakKey = useCallback(() => {
    const { speakingMode, isMicTaken, isSpeakKeyPressed } = Store.store.getState().webrtc;
    if (!isSpeakKeyPressed) return;
    Store.store.dispatch(Store.setWebRTC({ isSpeakKeyPressed: false }));
    if (speakingMode !== 'key') return;

    micNodesRef.current.stream?.getAudioTracks().forEach((track) => {
      track.enabled = false;
    });

    if (isMicTaken) playSound('stopSpeaking');
  }, [playSound, micNodesRef]);

  const applyMicGain = useCallback(
    (volume: number) => {
      if (!micNodesRef.current.gain) return;
      micNodesRef.current.gain.gain.value = volume / (isMicrophoneAmplificationEnabledRef.current ? 20 : 100);
    },
    [micNodesRef, isMicrophoneAmplificationEnabledRef],
  );

  const changeMicVolume = useCallback(
    (volume: number) => {
      volume = Math.min(100, Math.max(0, volume));
      applyMicGain(volume);
      Store.store.dispatch(Store.setWebRTC({ micVolume: volume, isMicMuted: volume === 0 }));
      window.localStorage.setItem('mic-volume', volume.toString());
    },
    [applyMicGain],
  );

  const toggleMicMuted = useCallback(() => {
    const { isMicMuted, micVolume } = Store.store.getState().webrtc;

    if (isMicMuted) {
      changeMicVolume(getPreviousVolume('previous-mic-volume'));
    } else {
      localStorage.setItem('previous-mic-volume', micVolume.toString());
      changeMicVolume(0);
    }
  }, [changeMicVolume]);

  useEffect(() => {
    const changeInputAudioDevice = (inputAudioDevice: string) => {
      new Logger('WEB_RTC').info(`Input audio device updated: ${inputAudioDevice}`);
      inputAudioDeviceRef.current = inputAudioDevice;
      if (Store.store.getState().webrtc.isMicTaken) startSpeaking();
    };

    changeInputAudioDevice(ipc.systemSettings.inputAudioDevice.get());
    const unsubscribe = ipc.systemSettings.inputAudioDevice.onUpdate(changeInputAudioDevice);
    return () => unsubscribe();
  }, [startSpeaking, inputAudioDeviceRef]);

  useEffect(() => {
    const changeIsEchoCancellationEnabled = (isEchoCancellationEnabled: boolean) => {
      new Logger('WEB_RTC').info(`Echo cancellation updated: ${isEchoCancellationEnabled}`);
      isEchoCancellationEnabledRef.current = isEchoCancellationEnabled;
      if (Store.store.getState().webrtc.isMicTaken) startSpeaking();
    };

    changeIsEchoCancellationEnabled(ipc.systemSettings.isEchoCancellationEnabled.get());
    const unsubscribe = ipc.systemSettings.isEchoCancellationEnabled.onUpdate(changeIsEchoCancellationEnabled);
    return () => unsubscribe();
  }, [startSpeaking, isEchoCancellationEnabledRef]);

  useEffect(() => {
    const changeIsNoiseCancellationEnabled = (isNoiseCancellationEnabled: boolean) => {
      new Logger('WEB_RTC').info(`Noise cancellation updated: ${isNoiseCancellationEnabled}`);
      isNoiseCancellationEnabledRef.current = isNoiseCancellationEnabled;
      if (Store.store.getState().webrtc.isMicTaken) startSpeaking();
    };

    changeIsNoiseCancellationEnabled(ipc.systemSettings.isNoiseCancellationEnabled.get());
    const unsubscribe = ipc.systemSettings.isNoiseCancellationEnabled.onUpdate(changeIsNoiseCancellationEnabled);
    return () => unsubscribe();
  }, [startSpeaking, isNoiseCancellationEnabledRef]);

  useEffect(() => {
    const changeIsMicrophoneAmplificationEnabled = (isMicrophoneAmplificationEnabled: boolean) => {
      new Logger('WEB_RTC').info(`Microphone amplification updated: ${isMicrophoneAmplificationEnabled}`);
      isMicrophoneAmplificationEnabledRef.current = isMicrophoneAmplificationEnabled;

      // This also runs on start, before the saved volume is read, so it must not change or save the volume.
      applyMicGain(Store.store.getState().webrtc.micVolume);
    };

    changeIsMicrophoneAmplificationEnabled(ipc.systemSettings.isMicrophoneAmplificationEnabled.get());
    const unsubscribe = ipc.systemSettings.isMicrophoneAmplificationEnabled.onUpdate(changeIsMicrophoneAmplificationEnabled);
    return () => unsubscribe();
  }, [applyMicGain, isMicrophoneAmplificationEnabledRef]);

  useEffect(() => {
    const changeSpeakingMode = (speakingMode: Types.SpeakingMode) => {
      new Logger('WEB_RTC').info(`Speaking mode updated: ${speakingMode}`);

      micNodesRef.current.stream?.getAudioTracks().forEach((track) => {
        track.enabled = speakingMode === 'key' ? Store.store.getState().webrtc.isSpeakKeyPressed : true;
      });

      Store.store.dispatch(Store.setWebRTC({ speakingMode }));
    };

    changeSpeakingMode(ipc.systemSettings.speakingMode.get());
    const unsubscribe = ipc.systemSettings.speakingMode.onUpdate(changeSpeakingMode);
    return () => unsubscribe();
  }, [micNodesRef]);

  return {
    initMicAudio,
    removeMicAudio,
    startSpeaking,
    stopSpeaking,
    pressSpeakKey,
    releaseSpeakKey,
    changeMicVolume,
    toggleMicMuted,
  };
};

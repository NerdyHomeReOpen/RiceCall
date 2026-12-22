import { useCallback, useEffect } from 'react';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import Logger from '@/utils/logger';

import { logFailure } from './log-failure';
import type { SharedRefs } from './useSharedRefs';
import { detectSpeaking } from './detect-speaking';

interface UseSpeakerAudioDependencies {
  initAudioContext: () => Promise<void>;
}

export type UseSpeakerAudioResult = {
  initSpeakerAudio: (userId: string, stream: MediaStream) => void;
  removeSpeakerAudio: (userId: string) => void;
  changeSpeakerVolume: (volume: number) => void;
  addSpeakerVolume: (value?: number) => void;
  subtractSpeakerVolume: (value?: number) => void;
  toggleSpeakerMuted: () => void;
};

const BASE_VOLUME = 4;

export const useSpeakerAudio = (refs: SharedRefs, { initAudioContext }: UseSpeakerAudioDependencies): UseSpeakerAudioResult => {
  const { audioContextRef, outputDestinationRef, masterGainNodeRef, speakerNodesRef, animationFrameIdsRef, speakerRef, audioProducerRef } = refs;

  const removeSpeakerAudio = useCallback(
    (userId: string) => {
      if (animationFrameIdsRef.current[userId]) {
        cancelAnimationFrame(animationFrameIdsRef.current[userId]);
        delete animationFrameIdsRef.current[userId];
      }

      if (speakerNodesRef.current[userId]) {
        const { stream, source, gain, analyser } = speakerNodesRef.current[userId];
        if (source) source.disconnect();
        if (gain) gain.disconnect();
        if (analyser) analyser.disconnect();
        if (stream) stream.getTracks().forEach((t) => t.stop());
        delete speakerNodesRef.current[userId];
      }

      Store.store.dispatch(Store.setSpeakingId({ id: userId, isSpeaking: false }));
    },
    [animationFrameIdsRef, speakerNodesRef],
  );

  const initSpeakerAudio = useCallback(
    (userId: string, stream: MediaStream) => {
      if (!audioContextRef.current || !outputDestinationRef.current || !masterGainNodeRef.current) {
        initAudioContext()
          .then(() => initSpeakerAudio(userId, stream))
          .catch(logFailure('Initialize speaker audio'));

        return;
      }

      removeSpeakerAudio(userId);

      stream.getAudioTracks().forEach((track) => {
        track.enabled = !Store.store.getState().webrtc.mutedById[userId];
      });

      const sourceNode = audioContextRef.current.createMediaStreamSource(stream);
      const gainNode = audioContextRef.current.createGain();
      gainNode.gain.value = 1;
      const analyserNode = audioContextRef.current.createAnalyser();
      speakerNodesRef.current[userId] = { stream, source: sourceNode, gain: gainNode, analyser: analyserNode };
      sourceNode.connect(gainNode);
      gainNode.connect(analyserNode);
      gainNode.connect(masterGainNodeRef.current);
      analyserNode.fftSize = 2048;
      const dataArray = new Uint8Array(analyserNode.fftSize) as Uint8Array<ArrayBuffer>;
      detectSpeaking(userId, analyserNode, dataArray, animationFrameIdsRef, audioProducerRef);
      const speaker = new Audio();
      speaker.srcObject = stream;
      speaker.volume = 0;
      speaker.autoplay = true;
      speaker.style.display = 'none';
      speaker.play().catch(logFailure('Play speaker audio'));
      speaker.remove();
    },
    [removeSpeakerAudio, initAudioContext, audioContextRef, outputDestinationRef, masterGainNodeRef, speakerNodesRef, animationFrameIdsRef, audioProducerRef],
  );

  const changeSpeakerVolume = useCallback(
    (volume: number) => {
      volume = Math.min(100, Math.max(0, volume));
      if (masterGainNodeRef.current) masterGainNodeRef.current.gain.value = volume / 100;
      const isSpeakerMuted = volume === 0;
      Store.store.dispatch(Store.setWebRTC({ speakerVolume: volume, isSpeakerMuted }));
      window.localStorage.setItem('speaker-volume', volume.toString());
      window.localStorage.setItem('is-speaker-muted', isSpeakerMuted.toString());
    },
    [masterGainNodeRef],
  );

  const addSpeakerVolume = useCallback(
    (value: number = BASE_VOLUME) => {
      changeSpeakerVolume(Store.store.getState().webrtc.speakerVolume + value);
    },
    [changeSpeakerVolume],
  );

  const subtractSpeakerVolume = useCallback(
    (value: number = BASE_VOLUME) => {
      changeSpeakerVolume(Store.store.getState().webrtc.speakerVolume - value);
    },
    [changeSpeakerVolume],
  );

  const toggleSpeakerMuted = useCallback(() => {
    if (Store.store.getState().webrtc.isSpeakerMuted) {
      const previousVolume = parseInt(localStorage.getItem('previous-speaker-volume') || '50');
      changeSpeakerVolume(previousVolume);
    } else {
      localStorage.setItem('previous-speaker-volume', Store.store.getState().webrtc.speakerVolume.toString() || '50');
      changeSpeakerVolume(0);
    }
  }, [changeSpeakerVolume]);

  useEffect(() => {
    const changeOutputAudioDevice = (outputAudioDevice: string) => {
      new Logger('WEB_RTC').info(`Output audio device updated: ${outputAudioDevice}`);
      const element = speakerRef.current;

      if (element && typeof element.setSinkId === 'function') {
        element.setSinkId(outputAudioDevice).catch((e: unknown) => {
          const errorMessage = e instanceof Error ? e.message : String(e);
          new Logger('WEB_RTC').warn(`Set output device failed: ${errorMessage}`);
        });
      }
    };

    changeOutputAudioDevice(ipc.systemSettings.outputAudioDevice.get());
    const unsubscribe = ipc.systemSettings.outputAudioDevice.onUpdate(changeOutputAudioDevice);
    return () => unsubscribe();
  }, [speakerRef]);

  return {
    initSpeakerAudio,
    removeSpeakerAudio,
    changeSpeakerVolume,
    addSpeakerVolume,
    subtractSpeakerVolume,
    toggleSpeakerMuted,
  };
};

import { useCallback, useRef } from 'react';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import Logger from '@/utils/logger';

import { logFailure } from './log-failure';
import type { SharedRefs } from './useSharedRefs';
import { createSpeakingCheck } from './detect-speaking';

interface UseMixAudioDependencies {
  initAudioContext: () => Promise<void>;
}

export type UseMixAudioResult = {
  initMixAudio: (systemStream: MediaStream) => void;
  removeMixAudio: () => void;
  startMixing: () => void;
  stopMixing: () => void;
  toggleMixMode: () => void;
  changeMixVolume: (volume: number) => void;
};

export const useMixAudio = (refs: SharedRefs, { initAudioContext }: UseMixAudioDependencies): UseMixAudioResult => {
  const { audioContextRef, inputDestinationRef, inputAnalyserRef, mixNodesRef, recorderGainRef, speakingChecksRef, audioProducerRef } = refs;

  // Counts every start and stop, so that a choice made for an earlier one is ignored.
  const mixIdRef = useRef(0);

  const removeMixAudio = useCallback(() => {
    delete speakingChecksRef.current['system'];

    if (mixNodesRef.current) {
      const { stream, source, gain } = mixNodesRef.current;
      if (source) source.disconnect();
      if (gain) gain.disconnect();
      if (stream) stream.getTracks().forEach((t) => t.stop());
      mixNodesRef.current = { stream: null, source: null, gain: null };
    }
  }, [mixNodesRef, speakingChecksRef]);

  const initMixAudio = useCallback(
    (systemStream: MediaStream) => {
      if (!audioContextRef.current || !inputDestinationRef.current || !inputAnalyserRef.current) {
        initAudioContext()
          .then(() => initMixAudio(systemStream))
          .catch(logFailure('Initialize mix audio'));

        return;
      }

      removeMixAudio();

      systemStream.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });

      const sourceNode = audioContextRef.current.createMediaStreamSource(systemStream);
      const gainNode = audioContextRef.current.createGain();
      gainNode.gain.value = Store.store.getState().webrtc.mixVolume / 100;
      mixNodesRef.current = { stream: systemStream, source: sourceNode, gain: gainNode };
      sourceNode.connect(gainNode);
      gainNode.connect(inputDestinationRef.current);
      gainNode.connect(inputAnalyserRef.current);
      if (recorderGainRef.current) gainNode.connect(recorderGainRef.current);
      speakingChecksRef.current['system'] = createSpeakingCheck('system', inputAnalyserRef.current, audioProducerRef);
    },
    [initAudioContext, removeMixAudio, audioContextRef, inputDestinationRef, inputAnalyserRef, mixNodesRef, recorderGainRef, speakingChecksRef, audioProducerRef],
  );

  const stopMixing = useCallback(() => {
    mixIdRef.current++;
    ipc.loopbackAudio.disable().catch(logFailure('Disable loopback audio'));
    removeMixAudio();
    Store.store.dispatch(Store.setWebRTC({ isMixModeActive: false }));
  }, [removeMixAudio]);

  const startMixing = useCallback(() => {
    if (!Store.store.getState().webrtc.isMicTaken) return;
    const mixId = ++mixIdRef.current;
    ipc.loopbackAudio.enable().catch(logFailure('Enable loopback audio'));

    navigator.mediaDevices
      .getDisplayMedia({
        video: true,
        audio: {
          channelCount: 2,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      })
      .then((stream) => {
        if (mixIdRef.current !== mixId) return stream.getTracks().forEach((track) => track.stop());

        for (const track of stream.getVideoTracks()) {
          track.stop();
          stream.removeTrack(track);
        }

        initMixAudio(stream);
      })
      .catch((e: unknown) => {
        const errorMessage = e instanceof Error ? e.message : String(e);
        new Logger('WEB_RTC').error(`Error capturing audio from system: ${errorMessage}`);
        if (mixIdRef.current === mixId) stopMixing();
      });

    Store.store.dispatch(Store.setWebRTC({ isMixModeActive: true }));
  }, [initMixAudio, stopMixing]);

  const toggleMixMode = useCallback(() => {
    if (Store.store.getState().webrtc.isMixModeActive) stopMixing();
    else startMixing();
  }, [startMixing, stopMixing]);

  const changeMixVolume = useCallback(
    (volume: number) => {
      volume = Math.min(100, Math.max(0, volume));
      if (mixNodesRef.current.gain) mixNodesRef.current.gain.gain.value = volume / 100;
      Store.store.dispatch(Store.setWebRTC({ mixVolume: volume }));
      window.localStorage.setItem('mix-volume', volume.toString());
    },
    [mixNodesRef],
  );

  return { initMixAudio, removeMixAudio, startMixing, stopMixing, toggleMixMode, changeMixVolume };
};

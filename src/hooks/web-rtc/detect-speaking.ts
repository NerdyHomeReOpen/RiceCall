import type { RefObject } from 'react';
import type * as mediasoupClient from 'mediasoup-client';

import * as Store from '@/store';

const setIsSpeaking = (id: string, isSpeaking: boolean) => {
  if (!!Store.store.getState().webrtc.speakingById[id] === isSpeaking) return;
  Store.store.dispatch(Store.setSpeakingId({ id, isSpeaking }));
};

// Gives what looks at the sound once. The clock of the audio context runs it.
export function createSpeakingCheck(targetId: string, analyserNode: AnalyserNode, audioProducerRef: RefObject<mediasoupClient.types.Producer | null>): () => void {
  const samples = new Uint8Array(analyserNode.fftSize);

  if (targetId !== 'user') {
    return () => {
      analyserNode.getByteTimeDomainData(samples);

      // The browser rounds a sample down, so the smallest noise is 127 or 128.
      setIsSpeaking(
        targetId,
        samples.some((sample) => sample < 127 || sample > 128),
      );
    };
  }

  return () => {
    analyserNode.getByteTimeDomainData(samples);
    const volume = Math.sqrt(samples.reduce((sum, sample) => sum + ((sample - 128) / 128) ** 2, 0) / samples.length);
    const volumePercent = Math.min(100, Math.round((volume / 0.5) * 100) - 1);
    const isSpeaking = volumePercent > Store.store.getState().webrtc.voiceThreshold;
    Store.store.dispatch(Store.setWebRTC(isSpeaking ? { volumePercent, volumeLevel: Math.ceil(volumePercent / 10) - 1 } : { volumePercent: 0, volumeLevel: 0 }));

    if (isSpeaking) audioProducerRef.current?.resume();
    else audioProducerRef.current?.pause();

    setIsSpeaking(targetId, isSpeaking);
  };
}

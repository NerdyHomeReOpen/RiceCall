import { useCallback, useEffect, useRef } from 'react';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import Logger from '@/utils/logger';
import { setOutputDevice } from '@/utils/output-device';

import { logFailure } from './log-failure';
import type { SharedRefs } from './useSharedRefs';

export type UseAudioContextResult = { initAudioContext: () => Promise<void> };

const WORKLET_CODE = `
class RecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffers = [];
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const left = input[0];
    const right = input[1] || input[0];
    this.port.postMessage({ left, right });
    return true;
  }
}

registerProcessor('recorder-processor', RecorderProcessor);

class ClockProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.count = 0;
  }

  process() {
    if (++this.count % 6 === 0) this.port.postMessage(null);
    return true;
  }
}

registerProcessor('clock-processor', ClockProcessor);
`;

export const useAudioContext = (refs: SharedRefs): UseAudioContextResult => {
  const { audioContextRef, inputDestinationRef, outputDestinationRef, recorderDestinationRef, inputAnalyserRef, masterGainNodeRef, speakerRef, speakingChecksRef } = refs;
  const initPromiseRef = useRef<Promise<void> | null>(null);

  const initAudioContext = useCallback(async (): Promise<void> => {
    if (initPromiseRef.current) return initPromiseRef.current;

    const run = async () => {
      if (audioContextRef.current) await audioContextRef.current.close();
      if (inputDestinationRef.current) inputDestinationRef.current.disconnect();
      if (outputDestinationRef.current) outputDestinationRef.current.disconnect();
      if (recorderDestinationRef.current) recorderDestinationRef.current.disconnect();
      if (inputAnalyserRef.current) inputAnalyserRef.current.disconnect();
      if (masterGainNodeRef.current) masterGainNodeRef.current.disconnect();

      if (speakerRef.current) {
        speakerRef.current.srcObject = null;
        speakerRef.current.pause();
        speakerRef.current.remove();
      }

      const audioContext = new AudioContext();
      await audioContext.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET_CODE], { type: 'text/javascript' })));
      audioContextRef.current = audioContext;
      inputDestinationRef.current = audioContext.createMediaStreamDestination();
      outputDestinationRef.current = audioContext.createMediaStreamDestination();
      recorderDestinationRef.current = audioContext.createMediaStreamDestination();
      inputAnalyserRef.current = audioContext.createAnalyser();
      inputAnalyserRef.current.fftSize = 2048;
      masterGainNodeRef.current = audioContext.createGain();
      masterGainNodeRef.current.gain.value = Store.store.getState().webrtc.speakerVolume / 100;
      masterGainNodeRef.current.connect(outputDestinationRef.current!);

      // Some 60 times a second. A page in the background gets no animation frames and slower timers, but the audio thread goes on.
      const clock = new AudioWorkletNode(audioContext, 'clock-processor');

      clock.port.onmessage = () => Object.values(speakingChecksRef.current).forEach((check) => check());
      clock.connect(outputDestinationRef.current);
      speakerRef.current = new Audio();
      setOutputDevice(speakerRef.current, ipc.systemSettings.outputAudioDevice.get());
      speakerRef.current.srcObject = outputDestinationRef.current.stream;
      speakerRef.current.volume = 1;
      speakerRef.current.autoplay = true;
      speakerRef.current.style.display = 'none';
      speakerRef.current.play().catch(logFailure('Play speaker output'));
      document.body.appendChild(speakerRef.current);
      new Logger('WEB_RTC').info('Initialized audio context');
    };

    initPromiseRef.current = run().finally(() => {
      initPromiseRef.current = null;
    });

    return initPromiseRef.current;
  }, [audioContextRef, inputDestinationRef, outputDestinationRef, recorderDestinationRef, inputAnalyserRef, masterGainNodeRef, speakerRef, speakingChecksRef]);

  useEffect(() => {
    const initAudioOnInteraction = () => {
      if (!audioContextRef.current || !speakerRef.current) initAudioContext().catch(logFailure('Initialize audio context'));
      else {
        if (audioContextRef.current.state === 'suspended') audioContextRef.current.resume().catch(logFailure('Resume audio context'));
        speakerRef.current.play().catch(logFailure('Play speaker output'));
      }
    };

    document.addEventListener('click', initAudioOnInteraction, { capture: true });
    document.addEventListener('keydown', initAudioOnInteraction, { capture: true });

    return () => {
      document.removeEventListener('click', initAudioOnInteraction, { capture: true });
      document.removeEventListener('keydown', initAudioOnInteraction, { capture: true });
    };
  }, [initAudioContext, audioContextRef, speakerRef]);

  return { initAudioContext };
};

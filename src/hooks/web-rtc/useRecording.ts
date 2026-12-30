import { useCallback } from 'react';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import { RecordedAudio } from '@/utils/recorded-audio';

import { logFailure } from './log-failure';
import type { SharedRefs } from './useSharedRefs';

interface UseRecordingDependencies {
  initAudioContext: () => Promise<void>;
}

export type UseRecordingResult = { startRecording: () => void; stopRecording: () => void; toggleRecording: () => void };

const ASK_AGAIN_DELAY_MS = 60_000;

// A window with the same ID would replace the one that asks about another recording.
let questionCount = 0;

async function save(wav: ArrayBuffer): Promise<boolean> {
  try {
    return await ipc.record.save(wav);
  } catch (e) {
    logFailure('Save recording')(e);
    return false;
  }
}

// Whether the user wants the recording to be saved again. Closing the window is no answer, so the question comes back.
async function askToSaveAgain(): Promise<boolean> {
  for (;;) {
    let answer: 'save' | 'cancel' | null = null;

    await ipc.popup.ask(
      { type: 'dialogError', id: `saveRecordFailed-${++questionCount}`, initialData: { message: 'message:save-record-failed', isCancelAnswered: true } },
      (data) => void (answer = data === 'cancel' ? 'cancel' : 'save'),
    );

    if (answer) return answer === 'save';
    await new Promise((resolve) => setTimeout(resolve, ASK_AGAIN_DELAY_MS));
  }
}

async function saveRecording(wav: ArrayBuffer): Promise<void> {
  while (!(await save(wav))) if (!(await askToSaveAgain())) return;
}

export const useRecording = (refs: SharedRefs, { initAudioContext }: UseRecordingDependencies): UseRecordingResult => {
  const { audioContextRef, recorderDestinationRef, recorderGainRef, micNodesRef, mixNodesRef, masterGainNodeRef, recordedAudioRef, recordTimerRef } = refs;

  const startRecording = useCallback(() => {
    if (!audioContextRef.current || !recorderDestinationRef.current) {
      initAudioContext()
        .then(() => startRecording())
        .catch(logFailure('Start recording'));

      return;
    }

    Store.store.dispatch(Store.setWebRTC({ recordTime: 0 }));
    recorderGainRef.current = audioContextRef.current.createGain();
    recorderGainRef.current.connect(recorderDestinationRef.current);
    micNodesRef.current.gain?.connect(recorderGainRef.current);
    mixNodesRef.current.gain?.connect(recorderGainRef.current);
    masterGainNodeRef.current?.connect(recorderGainRef.current);
    const recorderNode = new AudioWorkletNode(audioContextRef.current, 'recorder-processor');
    recorderGainRef.current.connect(recorderNode);
    const recordedAudio = new RecordedAudio(audioContextRef.current.sampleRate);
    recordedAudioRef.current = recordedAudio;
    recorderNode.port.onmessage = ({ data: { left, right } }) => recordedAudio.add(left, right);

    recordTimerRef.current = setInterval(() => {
      Store.store.dispatch(Store.setWebRTC({ recordTime: Store.store.getState().webrtc.recordTime + 1 }));
    }, 1000);

    Store.store.dispatch(Store.setWebRTC({ isRecording: true }));
  }, [initAudioContext, audioContextRef, recorderDestinationRef, recorderGainRef, micNodesRef, mixNodesRef, masterGainNodeRef, recordedAudioRef, recordTimerRef]);

  const stopRecording = useCallback(() => {
    const recordedAudio = recordedAudioRef.current;
    recorderGainRef.current?.disconnect();
    recorderGainRef.current = null;
    if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    recordTimerRef.current = null;
    recordedAudioRef.current = null;
    Store.store.dispatch(Store.setWebRTC({ isRecording: false }));
    if (recordedAudio) void saveRecording(recordedAudio.toWav());
  }, [recorderGainRef, recordTimerRef, recordedAudioRef]);

  const toggleRecording = useCallback(() => {
    if (Store.store.getState().webrtc.isRecording) stopRecording();
    else startRecording();
  }, [startRecording, stopRecording]);

  return { startRecording, stopRecording, toggleRecording };
};

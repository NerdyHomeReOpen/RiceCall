import { useRef } from 'react';
import type { RefObject } from 'react';
import * as mediasoupClient from 'mediasoup-client';

import type * as Types from '@/types';

import type { RecordedAudio } from '@/utils/recorded-audio';

export type SharedRefs = {
  // What looks whether somebody speaks, by their ID.
  speakingChecksRef: RefObject<{ [userId: string]: () => void }>;
  audioContextRef: RefObject<AudioContext | null>;
  audioProducerRef: RefObject<mediasoupClient.types.Producer<mediasoupClient.types.AppData> | null>;
  speakerRef: RefObject<HTMLAudioElement | null>;
  micNodesRef: RefObject<{ stream: MediaStream | null; source: MediaStreamAudioSourceNode | null; gain: GainNode | null }>;
  mixNodesRef: RefObject<{ stream: MediaStream | null; source: MediaStreamAudioSourceNode | null; gain: GainNode | null }>;
  speakerNodesRef: RefObject<{ [id: string]: { stream: MediaStream | null; source: MediaStreamAudioSourceNode | null; gain: GainNode | null; analyser: AnalyserNode | null } }>;
  masterGainNodeRef: RefObject<GainNode | null>;
  inputAnalyserRef: RefObject<AnalyserNode | null>;
  inputDestinationRef: RefObject<MediaStreamAudioDestinationNode | null>;
  outputDestinationRef: RefObject<MediaStreamAudioDestinationNode | null>;
  recorderDestinationRef: RefObject<MediaStreamAudioDestinationNode | null>;
  recorderGainRef: RefObject<GainNode | null>;
  bitrateRef: RefObject<number>;
  deviceRef: RefObject<mediasoupClient.types.Device>;
  sendTransportRef: RefObject<mediasoupClient.types.Transport<mediasoupClient.types.AppData> | null>;
  receiveTransportRef: RefObject<mediasoupClient.types.Transport<mediasoupClient.types.AppData> | null>;
  // Where the voice connection of the channel goes, also when it does not get there.
  sfuAddressRef: RefObject<Types.SfuDiagnosisInfo | null>;
  consumersRef: RefObject<{ [producerId: string]: mediasoupClient.types.Consumer<mediasoupClient.types.AppData> }>;
  isMicrophoneAmplificationEnabledRef: RefObject<boolean>;
  inputAudioDeviceRef: RefObject<string | null>;
  outputAudioDeviceRef: RefObject<string>;
  isEchoCancellationEnabledRef: RefObject<boolean>;
  isNoiseCancellationEnabledRef: RefObject<boolean>;
  recordedAudioRef: RefObject<RecordedAudio | null>;
  recordTimerRef: RefObject<NodeJS.Timeout | null>;
};

export const useSharedRefs = (): SharedRefs => {
  const speakingChecksRef = useRef<{ [userId: string]: () => void }>({});
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioProducerRef = useRef<mediasoupClient.types.Producer | null>(null);
  const speakerRef = useRef<HTMLAudioElement | null>(null);

  const micNodesRef = useRef<{
    stream: MediaStream | null;
    source: MediaStreamAudioSourceNode | null;
    gain: GainNode | null;
  }>({ stream: null, source: null, gain: null });

  const mixNodesRef = useRef<{
    stream: MediaStream | null;
    source: MediaStreamAudioSourceNode | null;
    gain: GainNode | null;
  }>({ stream: null, source: null, gain: null });

  const speakerNodesRef = useRef<{
    [id: string]: {
      stream: MediaStream | null;
      source: MediaStreamAudioSourceNode | null;
      gain: GainNode | null;
      analyser: AnalyserNode | null;
    };
  }>({});

  const masterGainNodeRef = useRef<GainNode | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const inputDestinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const outputDestinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const recorderDestinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const recorderGainRef = useRef<GainNode | null>(null);
  const bitrateRef = useRef<number>(64000);
  const deviceRef = useRef<mediasoupClient.Device>(new mediasoupClient.Device());
  const sendTransportRef = useRef<mediasoupClient.types.Transport | null>(null);
  const receiveTransportRef = useRef<mediasoupClient.types.Transport | null>(null);
  const sfuAddressRef = useRef<Types.SfuDiagnosisInfo | null>(null);
  const consumersRef = useRef<{ [producerId: string]: mediasoupClient.types.Consumer }>({});
  const isMicrophoneAmplificationEnabledRef = useRef<boolean>(false);
  const inputAudioDeviceRef = useRef<string | null>(null);
  const outputAudioDeviceRef = useRef<string>('');
  const isEchoCancellationEnabledRef = useRef<boolean>(false);
  const isNoiseCancellationEnabledRef = useRef<boolean>(false);
  const recordedAudioRef = useRef<RecordedAudio | null>(null);
  const recordTimerRef = useRef<NodeJS.Timeout | null>(null);

  return {
    speakingChecksRef,
    audioContextRef,
    audioProducerRef,
    speakerRef,
    micNodesRef,
    mixNodesRef,
    speakerNodesRef,
    masterGainNodeRef,
    inputAnalyserRef,
    inputDestinationRef,
    outputDestinationRef,
    recorderDestinationRef,
    recorderGainRef,
    bitrateRef,
    deviceRef,
    sendTransportRef,
    receiveTransportRef,
    sfuAddressRef,
    consumersRef,
    isMicrophoneAmplificationEnabledRef,
    inputAudioDeviceRef,
    outputAudioDeviceRef,
    isEchoCancellationEnabledRef,
    isNoiseCancellationEnabledRef,
    recordedAudioRef,
    recordTimerRef,
  };
};

import { useCallback, useEffect, useRef } from 'react';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import Logger from '@/utils/logger';

import { logFailure } from './log-failure';
import type { SharedRefs } from './useSharedRefs';

type CandidatePairInfo = Pick<RTCIceCandidatePairStats, 'state' | 'currentRoundTripTime' | 'requestsSent' | 'responsesReceived' | 'localCandidateId' | 'remoteCandidateId'>;

interface UseSFUTransportDependencies {
  initAudioContext: () => Promise<void>;
  initSpeakerAudio: (userId: string, stream: MediaStream) => void;
  removeSpeakerAudio: (userId: string) => void;
  startSpeaking: () => void;
  stopSpeaking: () => void;
}

export type UseSFUTransportResult = {
  setupSend: (channelId: string) => Promise<void>;
  setupReceive: (channelId: string) => Promise<void>;
  closeSend: () => Promise<void>;
  closeReceive: () => void;
  consumeOne: (producerId: string, channelId: string) => Promise<void>;
  unconsumeOne: (producerId: string) => Promise<void>;
  takeMic: (channelId: string) => Promise<void>;
  releaseMic: () => Promise<void>;
  muteUser: (userId: string) => void;
  unmuteUser: (userId: string) => void;
  changeBitrate: (bitrate: number) => void;
};

const MAX_TRANSPORT_RETRY_COUNT = 3;

export const useSFUTransport = (refs: SharedRefs, { initAudioContext, initSpeakerAudio, removeSpeakerAudio, startSpeaking, stopSpeaking }: UseSFUTransportDependencies): UseSFUTransportResult => {
  const { audioProducerRef, inputDestinationRef, bitrateRef, deviceRef, sendTransportRef, receiveTransportRef, consumersRef } = refs;
  const currentChannelIdRef = useRef<string | null>(null);
  const sendRetryCountRef = useRef<number>(0);
  const receiveRetryCountRef = useRef<number>(0);
  const sendRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const receiveRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const consumeOne = useCallback(
    async (producerId: string, channelId: string) => {
      if (!receiveTransportRef.current) {
        new Logger('WEB_RTC').error('No recv transport found');
        return;
      }

      const result = await ipc.socket.emit('createSfuConsumer', {
        transportId: receiveTransportRef.current.id,
        producerId,
        rtpCapabilities: deviceRef.current.rtpCapabilities,
        channelId,
      });

      if (!result.ok) {
        new Logger('WEB_RTC').error(`Error creating consumer: ${result.error.message}`);
        return;
      }

      const consumerInfo = result.data;

      const consumer = await receiveTransportRef.current.consume({
        id: consumerInfo.id,
        kind: consumerInfo.kind,
        producerId: consumerInfo.producerId,
        appData: { userId: consumerInfo.userId },
        rtpParameters: consumerInfo.rtpParameters,
      });

      consumersRef.current[producerId] = consumer;
      const userId = consumer.appData.userId;
      if (!userId || typeof userId !== 'string') return;
      const stream = new MediaStream([consumer.track]);
      initSpeakerAudio(userId, stream);
      new Logger('WEB_RTC').info(`Consumed producer for User(${userId})`);
    },
    [initSpeakerAudio, receiveTransportRef, deviceRef, consumersRef],
  );

  const unconsumeOne = useCallback(
    async (producerId: string) => {
      const consumer = consumersRef.current[producerId];
      if (!consumer) return;
      const userId = consumer.appData.userId;
      if (!userId || typeof userId !== 'string') return;

      try {
        consumer.close();
      } catch {}

      delete consumersRef.current[producerId];
      removeSpeakerAudio(userId);
      new Logger('WEB_RTC').info(`Unconsumed producer for User(${userId})`);
    },
    [removeSpeakerAudio, consumersRef],
  );

  const setupSend = useCallback(
    async (channelId: string) => {
      if (!inputDestinationRef.current) {
        await initAudioContext();
        return await setupSend(channelId);
      }

      const track = inputDestinationRef.current.stream.getAudioTracks()[0];

      if (!track) {
        new Logger('WEB_RTC').error('Setup send transport failed: no input track available');
        return;
      }

      if (sendTransportRef.current) {
        const old = sendTransportRef.current;
        sendTransportRef.current = null;

        try {
          old.close();
        } catch {}
      }

      const transportResult = await ipc.socket.emit('createSfuTransport', { direction: 'send', channelId });

      if (!transportResult.ok) {
        new Logger('WEB_RTC').error(`Error creating send transport: ${transportResult.error.message}`);
        return;
      }

      const transport = transportResult.data;

      if (!deviceRef.current.loaded) {
        await deviceRef.current.load({ routerRtpCapabilities: transport.routerRtpCapabilities });
      }

      const sendTransport = deviceRef.current.createSendTransport(transport);

      sendTransport.on('connect', ({ dtlsParameters }, callback, errorCallback) => {
        ipc.socket
          .emit('connectSfuTransport', { transportId: sendTransport.id, dtlsParameters })
          .then((result) => {
            if (!result.ok) return errorCallback(new Error(result.error.message));
            new Logger('WEB_RTC').info('SendTransport connected to SFU');
            callback();
          })
          .catch(errorCallback);
      });

      sendTransport.on('produce', ({ kind, rtpParameters }, callback, errorCallback) => {
        ipc.socket
          .emit('createSfuProducer', { transportId: sendTransport.id, kind, rtpParameters, channelId })
          .then((result) => {
            if (!result.ok) return errorCallback(new Error(result.error.message));
            new Logger('WEB_RTC').info('SendTransport produced to SFU');
            callback({ id: result.data.id });
          })
          .catch(errorCallback);
      });

      sendTransport.on('connectionstatechange', async (s) => {
        new Logger('WEB_RTC').info(`SendTransport connection state = ${s}`);
        if (sendTransportRef.current !== sendTransport) return;

        if (s === 'connected') {
          sendRetryCountRef.current = 0;

          if (sendRetryTimerRef.current) {
            clearTimeout(sendRetryTimerRef.current);
            sendRetryTimerRef.current = null;
          }
        }

        if (s === 'failed' || s === 'disconnected' || s === 'closed') {
          let info: CandidatePairInfo | null = null;
          const stats = await sendTransport.getStats().catch(() => null);

          stats?.forEach((report) => {
            if (report.type === 'candidate-pair') {
              info = {
                state: report.state,
                currentRoundTripTime: report.currentRoundTripTime,
                requestsSent: report.requestsSent,
                responsesReceived: report.responsesReceived,
                localCandidateId: report.localCandidateId,
                remoteCandidateId: report.remoteCandidateId,
              };
            }
          });

          ipc.webrtc.signalStateChange({
            signalState: s,
            userId: localStorage.getItem('user-id') || 'unknown-user',
            channelId,
            info,
          });

          new Logger('WEB_RTC').error(`SendTransport connection stats: ${JSON.stringify(info)}`);

          if (currentChannelIdRef.current && sendRetryCountRef.current < MAX_TRANSPORT_RETRY_COUNT) {
            sendRetryCountRef.current++;
            const delay = 2000 * sendRetryCountRef.current;

            if (sendRetryTimerRef.current) {
              clearTimeout(sendRetryTimerRef.current);
            }

            sendRetryTimerRef.current = setTimeout(() => {
              sendRetryTimerRef.current = null;
              const channelId = currentChannelIdRef.current;
              if (!channelId) return;
              setupSend(channelId).catch(logFailure('Retry send transport'));
            }, delay);

            new Logger('WEB_RTC').info(`Retrying send transport in ${delay}ms (attempt ${sendRetryCountRef.current})`);
          }
        }
      });

      sendTransportRef.current = sendTransport;

      const producer = await sendTransport.produce({
        track,
        encodings: [{ maxBitrate: bitrateRef.current }],
        codecOptions: {
          opusStereo: true,
          opusDtx: false,
          opusFec: true,
          opusMaxPlaybackRate: 48000,
          opusMaxAverageBitrate: bitrateRef.current,
        },
        stopTracks: false,
      });

      producer.on('transportclose', () => {
        new Logger('WEB_RTC').info('Producer transport closed');
        if (audioProducerRef.current === producer) audioProducerRef.current = null;

        try {
          producer.close();
        } catch {}
      });

      producer.on('trackended', () => {
        new Logger('WEB_RTC').info('Producer track ended');
        if (audioProducerRef.current === producer) audioProducerRef.current = null;

        try {
          producer.close();
        } catch {}
      });

      audioProducerRef.current = producer;
    },
    [audioProducerRef, inputDestinationRef, bitrateRef, deviceRef, sendTransportRef, initAudioContext],
  );

  const setupReceive = useCallback(
    async (channelId: string) => {
      if (receiveTransportRef.current) {
        const old = receiveTransportRef.current;
        receiveTransportRef.current = null;

        try {
          old.close();
        } catch {}
      }

      for (const producerId of Object.keys(consumersRef.current)) {
        const consumer = consumersRef.current[producerId];
        const userId = consumer.appData.userId;

        try {
          consumer.close();
        } catch {}

        if (typeof userId === 'string') removeSpeakerAudio(userId);
      }

      consumersRef.current = {};
      const transportResult = await ipc.socket.emit('createSfuTransport', { direction: 'recv', channelId });

      if (!transportResult.ok) {
        new Logger('WEB_RTC').error(`Error creating recv transport: ${transportResult.error.message}`);
        return;
      }

      const transport = transportResult.data;

      if (!deviceRef.current.loaded) {
        await deviceRef.current.load({ routerRtpCapabilities: transport.routerRtpCapabilities });
      }

      const receiveTransport = deviceRef.current.createRecvTransport(transport);

      receiveTransport.on('connect', ({ dtlsParameters }, callback, errorCallback) => {
        ipc.socket
          .emit('connectSfuTransport', { transportId: receiveTransport.id, dtlsParameters })
          .then((result) => {
            if (!result.ok) return errorCallback(new Error(result.error.message));
            new Logger('WEB_RTC').info('RecvTransport connected to SFU');
            callback();
          })
          .catch(errorCallback);
      });

      receiveTransport.on('connectionstatechange', (s) => {
        new Logger('WEB_RTC').info(`RecvTransport connection state = ${s}`);
        if (receiveTransportRef.current !== receiveTransport) return;

        if (s === 'connected') {
          receiveRetryCountRef.current = 0;

          if (receiveRetryTimerRef.current) {
            clearTimeout(receiveRetryTimerRef.current);
            receiveRetryTimerRef.current = null;
          }
        }

        if (s === 'failed' || s === 'disconnected' || s === 'closed') {
          if (currentChannelIdRef.current && receiveRetryCountRef.current < MAX_TRANSPORT_RETRY_COUNT) {
            receiveRetryCountRef.current++;
            const delay = 2000 * receiveRetryCountRef.current;

            if (receiveRetryTimerRef.current) {
              clearTimeout(receiveRetryTimerRef.current);
            }

            receiveRetryTimerRef.current = setTimeout(() => {
              receiveRetryTimerRef.current = null;
              const channelId = currentChannelIdRef.current;
              if (!channelId) return;
              setupReceive(channelId).catch(logFailure('Retry recv transport'));
            }, delay);

            new Logger('WEB_RTC').info(`Retrying recv transport in ${delay}ms (attempt ${receiveRetryCountRef.current})`);
          }
        }
      });

      receiveTransportRef.current = receiveTransport;

      for (const producer of transport.producers ?? []) {
        consumeOne(producer.id, channelId).catch((e: unknown) => {
          new Logger('WEB_RTC').error(`Error consuming producer: ${e instanceof Error ? e.message : String(e)}`);
        });
      }
    },
    [consumeOne, removeSpeakerAudio, deviceRef, receiveTransportRef, consumersRef],
  );

  const closeSend = useCallback(async () => {
    currentChannelIdRef.current = null;
    sendRetryCountRef.current = 0;

    if (sendRetryTimerRef.current) {
      clearTimeout(sendRetryTimerRef.current);
      sendRetryTimerRef.current = null;
    }

    if (audioProducerRef.current) {
      const oldProducer = audioProducerRef.current;
      audioProducerRef.current = null;

      try {
        oldProducer.close();
      } catch {}
    }

    if (sendTransportRef.current) {
      const old = sendTransportRef.current;
      sendTransportRef.current = null;

      try {
        old.close();
      } catch {}
    }
  }, [sendTransportRef, audioProducerRef]);

  const closeReceive = useCallback(() => {
    currentChannelIdRef.current = null;
    receiveRetryCountRef.current = 0;

    if (receiveRetryTimerRef.current) {
      clearTimeout(receiveRetryTimerRef.current);
      receiveRetryTimerRef.current = null;
    }

    for (const producerId of Object.keys(consumersRef.current)) {
      const consumer = consumersRef.current[producerId];
      const userId = consumer.appData.userId;

      try {
        consumer.close();
      } catch {}

      if (typeof userId === 'string') removeSpeakerAudio(userId);
    }

    consumersRef.current = {};

    if (receiveTransportRef.current) {
      const old = receiveTransportRef.current;
      receiveTransportRef.current = null;

      try {
        old.close();
      } catch {}
    }
  }, [receiveTransportRef, consumersRef, removeSpeakerAudio]);

  const takeMic = useCallback(
    async (channelId: string) => {
      if (Store.store.getState().webrtc.isMicTaken) return;
      currentChannelIdRef.current = channelId;
      sendRetryCountRef.current = 0;

      if (sendRetryTimerRef.current) {
        clearTimeout(sendRetryTimerRef.current);
        sendRetryTimerRef.current = null;
      }

      await setupSend(channelId);
      startSpeaking();
    },
    [setupSend, startSpeaking],
  );

  const releaseMic = useCallback(async () => {
    if (!Store.store.getState().webrtc.isMicTaken) return;
    currentChannelIdRef.current = null;
    await closeSend();
    stopSpeaking();
  }, [closeSend, stopSpeaking]);

  const muteUser = useCallback(
    (userId: string) => {
      Object.values(consumersRef.current).forEach((consumer) => {
        if (consumer.appData.userId === userId) consumer.pause();
      });

      Store.store.dispatch(Store.setMutedId({ id: userId, isMuted: true }));
      window.localStorage.setItem('muted-by-id', JSON.stringify(Store.store.getState().webrtc.mutedById));
    },
    [consumersRef],
  );

  const unmuteUser = useCallback(
    (userId: string) => {
      Object.values(consumersRef.current).forEach((consumer) => {
        if (consumer.appData.userId === userId) consumer.resume();
      });

      Store.store.dispatch(Store.setMutedId({ id: userId, isMuted: false }));
      window.localStorage.setItem('muted-by-id', JSON.stringify(Store.store.getState().webrtc.mutedById));
    },
    [consumersRef],
  );

  const changeBitrate = useCallback(
    (bitrate: number) => {
      audioProducerRef.current?.setRtpEncodingParameters({ maxBitrate: bitrate });
      bitrateRef.current = bitrate;
    },
    [audioProducerRef, bitrateRef],
  );

  useEffect(() => {
    const unsubscribe = ipc.socket.on('joinSfuChannel', async ({ channelId }: { channelId: string }) => {
      const receiveTransport = receiveTransportRef.current;
      const send = sendTransportRef.current;
      const isReceiveHealthy = !!receiveTransport && !receiveTransport.closed && receiveTransport.connectionState === 'connected';
      const isSendHealthy = !Store.store.getState().webrtc.isMicTaken || (!!send && !send.closed && send.connectionState === 'connected');

      if (currentChannelIdRef.current === channelId && isReceiveHealthy && isSendHealthy) {
        new Logger('WEB_RTC').info(`Deduped joinSfuChannel on Channel(${channelId}): transport already healthy`);
        return;
      }

      currentChannelIdRef.current = channelId;
      sendRetryCountRef.current = 0;
      receiveRetryCountRef.current = 0;

      if (sendRetryTimerRef.current) {
        clearTimeout(sendRetryTimerRef.current);
        sendRetryTimerRef.current = null;
      }

      if (receiveRetryTimerRef.current) {
        clearTimeout(receiveRetryTimerRef.current);
        receiveRetryTimerRef.current = null;
      }

      await setupReceive(channelId).catch(logFailure('Set up recv transport'));

      if (Store.store.getState().webrtc.isMicTaken) {
        await setupSend(channelId).catch(logFailure('Set up send transport'));
      }
    });

    return () => unsubscribe();
  }, [setupReceive, setupSend, receiveTransportRef, sendTransportRef]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('leaveSfuChannel', () => {
      closeSend();
      closeReceive();
    });

    return () => unsubscribe();
  }, [closeSend, closeReceive]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('sfuProducerAdd', ({ userId, producerId, channelId }: { userId: string; producerId: string; channelId: string }) => {
      new Logger('WEB_RTC').info(`Producer added for User(${userId})`);

      consumeOne(producerId, channelId).catch((e: unknown) => {
        new Logger('WEB_RTC').error(`Error consuming producer: ${e instanceof Error ? e.message : String(e)}`);
      });
    });

    return () => unsubscribe();
  }, [consumeOne]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('sfuProducerRemove', ({ userId, producerId }: { userId: string; producerId: string }) => {
      new Logger('WEB_RTC').info(`Producer closed for User(${userId})`);

      unconsumeOne(producerId).catch((e: unknown) => {
        new Logger('WEB_RTC').error(`Error unconsuming producer: ${e instanceof Error ? e.message : String(e)}`);
      });
    });

    return () => unsubscribe();
  }, [unconsumeOne]);

  useEffect(() => {
    const interval = setInterval(async () => {
      const sendTransport = sendTransportRef.current;
      const receiveTransport = receiveTransportRef.current;
      const transport = sendTransport || receiveTransport;

      if (transport) {
        const s = transport.connectionState;

        if (s === 'connected') Store.store.dispatch(Store.setWebRTC({ status: 'connected' }));
        else if (s === 'failed') Store.store.dispatch(Store.setWebRTC({ status: 'failed' }));
        else if (s === 'new' || s === 'connecting') Store.store.dispatch(Store.setWebRTC({ status: 'connecting' }));
        else Store.store.dispatch(Store.setWebRTC({ status: 'disconnected' }));

        const activeTransport = [sendTransport, receiveTransport].find((t) => t?.connectionState === 'connected') ?? null;

        if (activeTransport) {
          const stats = await activeTransport.getStats().catch(() => null);

          stats?.forEach((report) => {
            if (report.type === 'candidate-pair' && report.state === 'succeeded') {
              if (report.currentRoundTripTime) {
                Store.store.dispatch(Store.setWebRTC({ latency: Math.round(report.currentRoundTripTime * 1000) }));
              }
            }
          });
        } else {
          Store.store.dispatch(Store.setWebRTC({ latency: 0 }));
        }
      } else {
        Store.store.dispatch(Store.setWebRTC({ status: 'disconnected', latency: 0 }));
      }
    }, 500);

    return () => clearInterval(interval);
  }, [sendTransportRef, receiveTransportRef]);

  return {
    setupSend,
    setupReceive,
    closeSend,
    closeReceive,
    consumeOne,
    unconsumeOne,
    takeMic,
    releaseMic,
    muteUser,
    unmuteUser,
    changeBitrate,
  };
};

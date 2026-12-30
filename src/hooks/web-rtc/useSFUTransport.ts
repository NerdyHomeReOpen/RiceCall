import { useCallback, useEffect, useRef } from 'react';
import type * as mediasoupClient from 'mediasoup-client';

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
  consumeOne: (producerId: string, channelId: string) => Promise<boolean>;
  unconsumeOne: (producerId: string) => Promise<void>;
  takeMic: (channelId: string) => Promise<void>;
  releaseMic: () => Promise<void>;
  muteUser: (userId: string) => void;
  unmuteUser: (userId: string) => void;
  changeBitrate: (bitrate: number) => void;
};

const MAX_TRANSPORT_RETRY_COUNT = 3;

// The only place that turns the track of a consumer on or off: mediasoup ignores a resume when it did not pause the consumer itself.
function applyMuted(consumer: mediasoupClient.types.Consumer): void {
  const { mutedById } = Store.store.getState().webrtc;

  if (mutedById[String(consumer.appData.userId)]) consumer.pause();
  else consumer.resume();
}

function isConnected(transport: mediasoupClient.types.Transport | null): boolean {
  return !!transport && !transport.closed && transport.connectionState === 'connected';
}

export const useSFUTransport = (refs: SharedRefs, { initAudioContext, initSpeakerAudio, removeSpeakerAudio, startSpeaking, stopSpeaking }: UseSFUTransportDependencies): UseSFUTransportResult => {
  const { audioProducerRef, inputDestinationRef, bitrateRef, deviceRef, sendTransportRef, receiveTransportRef, consumersRef } = refs;
  const currentChannelIdRef = useRef<string | null>(null);
  const sendRetryCountRef = useRef<number>(0);
  const receiveRetryCountRef = useRef<number>(0);
  const sendRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const receiveRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A setup that is no longer the latest one stops: the mic was left, the channel was left, or another setup has begun.
  const sendSetupIdRef = useRef<number>(0);

  const receiveSetupIdRef = useRef<number>(0);

  // The mic queue gives the user the mic; webrtc.isMicTaken follows once the connection for it is there.
  const isMicWantedRef = useRef<boolean>(false);

  // The consumers being created, by producer, with their transport. One that is taken out of here is no longer wanted.
  const pendingConsumersRef = useRef<Map<string, mediasoupClient.types.Transport>>(new Map());

  // Resolves to true when Main Service no longer has the transport, so that it has to be set up again.
  const consumeOne = useCallback(
    async (producerId: string, channelId: string) => {
      const transport = receiveTransportRef.current;

      if (!transport) {
        new Logger('WEB_RTC').error('No recv transport found');
        return false;
      }

      const pendingConsumers = pendingConsumersRef.current;
      const isWanted = () => pendingConsumers.get(producerId) === transport;
      if (consumersRef.current[producerId] || isWanted()) return false;
      pendingConsumers.set(producerId, transport);

      try {
        const result = await ipc.socket.emit('createSfuConsumer', {
          transportId: transport.id,
          producerId,
          rtpCapabilities: deviceRef.current.rtpCapabilities,
          channelId,
        });

        if (!result.ok) {
          new Logger('WEB_RTC').error(`Error creating consumer: ${result.error.message}`);

          // A producer that has just closed gets the same 404, but its sfuProducerRemove arrives first.
          return result.error.status === 404 && isWanted();
        }

        if (!isWanted()) return false;
        const consumerInfo = result.data;

        const consumer = await transport.consume({
          id: consumerInfo.id,
          kind: consumerInfo.kind,
          producerId: consumerInfo.producerId,
          appData: { userId: consumerInfo.userId },
          rtpParameters: consumerInfo.rtpParameters,
        });

        if (!isWanted()) {
          consumer.close();
          return false;
        }

        consumersRef.current[producerId] = consumer;
        const userId = consumer.appData.userId;
        if (!userId || typeof userId !== 'string') return false;
        applyMuted(consumer);
        const stream = new MediaStream([consumer.track]);
        initSpeakerAudio(userId, stream);
        new Logger('WEB_RTC').info(`Consumed producer for User(${userId})`);
        return false;
      } finally {
        if (isWanted()) pendingConsumers.delete(producerId);
      }
    },
    [initSpeakerAudio, receiveTransportRef, deviceRef, consumersRef],
  );

  const unconsumeOne = useCallback(
    async (producerId: string) => {
      pendingConsumersRef.current.delete(producerId);
      const consumer = consumersRef.current[producerId];
      if (!consumer) return;
      const userId = consumer.appData.userId;
      if (!userId || typeof userId !== 'string') return;

      try {
        consumer.close();
      } catch {
        // The consumer is forgotten and its audio removed below either way.
      }

      delete consumersRef.current[producerId];
      removeSpeakerAudio(userId);
      new Logger('WEB_RTC').info(`Unconsumed producer for User(${userId})`);
    },
    [removeSpeakerAudio, consumersRef],
  );

  // Throws when the connection cannot be made. onBroken is called when it was made and is to be set up again.
  const openSend = useCallback(
    async (channelId: string, isCurrent: () => boolean, onBroken: () => void) => {
      const track = inputDestinationRef.current?.stream.getAudioTracks()[0];
      if (!track) throw new Error('no input track available');

      if (sendTransportRef.current) {
        const old = sendTransportRef.current;
        sendTransportRef.current = null;

        try {
          old.close();
        } catch {
          // The old transport is no longer in use; the one created below replaces it.
        }
      }

      const transportResult = await ipc.socket.emit('createSfuTransport', { direction: 'send', channelId });
      if (!transportResult.ok) throw new Error(transportResult.error.message);
      const transport = transportResult.data;

      if (!deviceRef.current.loaded) {
        await deviceRef.current.load({ routerRtpCapabilities: transport.routerRtpCapabilities });
      }

      if (!isCurrent()) return;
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
          });

          new Logger('WEB_RTC').error(`SendTransport connection stats: ${JSON.stringify(info)}`);
          if (sendTransportRef.current !== sendTransport) return;

          if (currentChannelIdRef.current && sendRetryCountRef.current < MAX_TRANSPORT_RETRY_COUNT) {
            sendRetryCountRef.current++;
            const delay = 2000 * sendRetryCountRef.current;

            if (sendRetryTimerRef.current) {
              clearTimeout(sendRetryTimerRef.current);
            }

            sendRetryTimerRef.current = setTimeout(() => {
              sendRetryTimerRef.current = null;
              onBroken();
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
        } catch {
          // The transport has already closed its producer, so nothing is left to release.
        }
      });

      producer.on('trackended', () => {
        new Logger('WEB_RTC').info('Producer track ended');
        if (audioProducerRef.current === producer) audioProducerRef.current = null;

        try {
          producer.close();
        } catch {
          // A producer whose track has ended sends no sound, so leaving it open does no harm.
        }
      });

      audioProducerRef.current = producer;
    },
    [audioProducerRef, inputDestinationRef, bitrateRef, deviceRef, sendTransportRef],
  );

  // The mic queue does not ask again, so this tries until the connection is there or the mic is left.
  const setupSend = useCallback(
    async (channelId: string, failureCount = 0) => {
      const setupId = ++sendSetupIdRef.current;
      const isCurrent = () => sendSetupIdRef.current === setupId;

      try {
        if (!inputDestinationRef.current) await initAudioContext();
        if (isCurrent()) await openSend(channelId, isCurrent, () => void setupSend(channelId));
      } catch (e) {
        if (!isCurrent()) return;
        logFailure('Set up send transport')(e);

        // A connection without a voice must not pass for a good one at the next joinSfuChannel.
        sendTransportRef.current?.close();

        if (sendRetryTimerRef.current) clearTimeout(sendRetryTimerRef.current);
        const attempt = failureCount + 1;
        const delay = 2000 * Math.min(attempt, MAX_TRANSPORT_RETRY_COUNT);

        sendRetryTimerRef.current = setTimeout(() => {
          sendRetryTimerRef.current = null;
          void setupSend(channelId, attempt);
        }, delay);

        new Logger('WEB_RTC').info(`Retrying send transport in ${delay}ms (attempt ${attempt})`);
        return;
      }

      if (isCurrent() && !Store.store.getState().webrtc.isMicTaken) startSpeaking();
    },
    [inputDestinationRef, sendTransportRef, initAudioContext, openSend, startSpeaking],
  );

  const setupReceive = useCallback(
    async (channelId: string) => {
      const setupId = ++receiveSetupIdRef.current;
      pendingConsumersRef.current.clear();

      if (receiveTransportRef.current) {
        const old = receiveTransportRef.current;
        receiveTransportRef.current = null;

        try {
          old.close();
        } catch {
          // The old transport is no longer in use; the one created below replaces it.
        }
      }

      for (const producerId of Object.keys(consumersRef.current)) {
        const consumer = consumersRef.current[producerId];
        const userId = consumer.appData.userId;

        try {
          consumer.close();
        } catch {
          // The consumer is forgotten and its audio removed below either way.
        }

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

      if (receiveSetupIdRef.current !== setupId) return;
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

  // Consumes on the transport in use, which may be gone from Main Service after a restart.
  const listenTo = useCallback(
    async (producerId: string, channelId: string) => {
      const transport = receiveTransportRef.current;
      const isTransportLost = await consumeOne(producerId, channelId);

      // Several speakers can find out at the same time; the first one has replaced the transport by then.
      if (isTransportLost && receiveTransportRef.current === transport) await setupReceive(channelId);
    },
    [consumeOne, setupReceive, receiveTransportRef],
  );

  // The sfuProducerAdd and sfuProducerRemove of a lost connection never arrive, so the consumers are compared with who speaks now.
  const alignConsumers = useCallback(
    (producers: { producerId: string; userId: string }[], channelId: string) => {
      const ownUserId = Store.store.getState().user.data.userId;
      const producerIds = new Set(producers.filter(({ userId }) => userId !== ownUserId).map(({ producerId }) => producerId));

      for (const producerId of [...Object.keys(consumersRef.current), ...pendingConsumersRef.current.keys()]) {
        if (!producerIds.has(producerId)) unconsumeOne(producerId).catch(logFailure('Unconsume producer'));
      }

      for (const producerId of producerIds) listenTo(producerId, channelId).catch(logFailure('Consume producer'));
    },
    [listenTo, unconsumeOne, consumersRef],
  );

  const closeSend = useCallback(async () => {
    sendSetupIdRef.current++;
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
      } catch {
        // Closing the transport below closes its producer too.
      }
    }

    if (sendTransportRef.current) {
      const old = sendTransportRef.current;
      sendTransportRef.current = null;

      try {
        old.close();
      } catch {
        // Nothing uses the old transport any more; the next setupSend creates its own.
      }
    }
  }, [sendTransportRef, audioProducerRef]);

  const closeReceive = useCallback(() => {
    receiveSetupIdRef.current++;
    pendingConsumersRef.current.clear();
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
      } catch {
        // Closing the transport below closes its consumers too.
      }

      if (typeof userId === 'string') removeSpeakerAudio(userId);
    }

    consumersRef.current = {};

    if (receiveTransportRef.current) {
      const old = receiveTransportRef.current;
      receiveTransportRef.current = null;

      try {
        old.close();
      } catch {
        // Nothing uses the old transport any more; the next setupReceive creates its own.
      }
    }
  }, [receiveTransportRef, consumersRef, removeSpeakerAudio]);

  const leaveChannel = useCallback(() => {
    currentChannelIdRef.current = null;
    closeSend().catch(logFailure('Close send transport'));
    closeReceive();
  }, [closeSend, closeReceive]);

  const takeMic = useCallback(
    async (channelId: string) => {
      // After a start the mic queue can be there before the channel; the mic button calls again with its id.
      if (!channelId || Store.store.getState().webrtc.isMicTaken) return;

      isMicWantedRef.current = true;
      currentChannelIdRef.current = channelId;
      sendRetryCountRef.current = 0;

      if (sendRetryTimerRef.current) {
        clearTimeout(sendRetryTimerRef.current);
        sendRetryTimerRef.current = null;
      }

      await setupSend(channelId);
    },
    [setupSend],
  );

  const releaseMic = useCallback(async () => {
    isMicWantedRef.current = false;
    await closeSend();
    stopSpeaking();
  }, [closeSend, stopSpeaking]);

  const setIsUserMuted = useCallback(
    (userId: string, isMuted: boolean) => {
      Store.store.dispatch(Store.setMutedId({ id: userId, isMuted }));
      window.localStorage.setItem('muted-by-id', JSON.stringify(Store.store.getState().webrtc.mutedById));
      Object.values(consumersRef.current).forEach(applyMuted);
    },
    [consumersRef],
  );

  const muteUser = useCallback((userId: string) => setIsUserMuted(userId, true), [setIsUserMuted]);
  const unmuteUser = useCallback((userId: string) => setIsUserMuted(userId, false), [setIsUserMuted]);

  const changeBitrate = useCallback(
    (bitrate: number) => {
      audioProducerRef.current?.setRtpEncodingParameters({ maxBitrate: bitrate });
      bitrateRef.current = bitrate;
    },
    [audioProducerRef, bitrateRef],
  );

  useEffect(() => {
    const unsubscribe = ipc.socket.on('joinSfuChannel', async ({ channelId, producers }) => {
      const isSameChannel = currentChannelIdRef.current === channelId;
      const ownProducerId = audioProducerRef.current?.id;

      // Main Service up to 0.5.2 sends no producers; the state of the connection decides alone then.
      const isOwnProducerKnown = !producers || producers.some(({ producerId }) => producerId === ownProducerId);

      const isSendKept = isSameChannel && isConnected(sendTransportRef.current) && isOwnProducerKnown;
      const isReceiveKept = isSameChannel && isConnected(receiveTransportRef.current) && !!producers;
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

      if (isReceiveKept) {
        new Logger('WEB_RTC').info(`Deduped joinSfuChannel on Channel(${channelId}): transport already healthy`);
        alignConsumers(producers, channelId);
      } else {
        await setupReceive(channelId).catch(logFailure('Set up recv transport'));
      }

      if (isMicWantedRef.current && !isSendKept) await setupSend(channelId).catch(logFailure('Set up send transport'));
    });

    return () => unsubscribe();
  }, [setupReceive, setupSend, alignConsumers, audioProducerRef, receiveTransportRef, sendTransportRef]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('leaveSfuChannel', leaveChannel);
    return () => unsubscribe();
  }, [leaveChannel]);

  // After a break of more than a minute the user is out of the channel, and only the userUpdate of the new connection says so.
  useEffect(() => {
    const unsubscribe = ipc.socket.on('userUpdate', (...args) => {
      if (args.some(({ update }) => update.currentChannelId === null)) leaveChannel();
    });

    return () => unsubscribe();
  }, [leaveChannel]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('sfuProducerAdd', ({ userId, producerId, channelId }: { userId: string; producerId: string; channelId: string }) => {
      new Logger('WEB_RTC').info(`Producer added for User(${userId})`);

      listenTo(producerId, channelId).catch((e: unknown) => {
        new Logger('WEB_RTC').error(`Error consuming producer: ${e instanceof Error ? e.message : String(e)}`);
      });
    });

    return () => unsubscribe();
  }, [listenTo]);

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
